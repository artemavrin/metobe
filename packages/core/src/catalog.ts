import "server-only";
import { auth } from "@ai-sdk/mcp";
import type {
  ApprovalPolicy,
  CatalogAccessMode,
  CatalogConfig,
  CatalogTool,
  CatalogType,
  CredentialMode,
} from "@metobe/contracts/catalog";
import type { ProxyMode } from "@metobe/contracts/models";
import {
  catalogAccess,
  catalogItems,
  connections,
  oauthFlows,
} from "@metobe/db/schema/catalog";
import type { CatalogItem } from "@metobe/db/schema/catalog";
import { and, asc, eq, lt, sql } from "drizzle-orm";

import { pathSecretOf } from "./api-call";
import { forgetSpec } from "./api-specs";
import type { ApiSpec } from "./api-specs";
import { approvalsFor, catalogToolsOf, checkApi } from "./api-tools";
import { configChanged } from "./config-bus";
import { getDb } from "./db";
import { checkServer, ownerFor, redirectTarget } from "./mcp";
import { StoredOAuth } from "./mcp-oauth";
import { fetchFor } from "./net";
import {
  listSecretHints,
  removeSecret,
  removeSecrets,
  setSecret,
  withSecret,
} from "./secrets";
import type { Owner } from "./secrets";

export type { CatalogItem } from "@metobe/db/schema/catalog";

// The admin's catalog (ARCH §5.4, §8, §17.8): an MCP server is added by URL and auth, checked at once — its tools
// listed on the spot; an API, by its OpenAPI description — its operations are the tools. Then narrowed (allowlist)
// and given a policy per tool. A per-user server is checked with the admin's own connection, when there is one.
// Every change goes out as `config:changed`.

export const listCatalog = () => {
  const { db } = getDb();
  return db.select().from(catalogItems).orderBy(asc(catalogItems.title));
};

export const getCatalogItem = async (id: string) => {
  const { db } = getDb();
  const [item] = await db
    .select()
    .from(catalogItems)
    .where(eq(catalogItems.id, id))
    .limit(1);
  return item ?? null;
};

export const createCatalogItem = async (input: {
  key: string;
  title: string;
  config: CatalogConfig;
  credentialMode: CredentialMode;
  logo?: string | null;
  type?: CatalogType;
  specId?: string;
  approvalPolicy?: ApprovalPolicy;
  tools?: CatalogTool[];
}) => {
  const { db } = getDb();
  const [item] = await db.insert(catalogItems).values(input).returning();
  if (!item) {
    throw new Error("the catalog item was not created");
  }
  await configChanged({ catalogId: item.id });
  return item;
};

export const updateCatalogItem = async (
  id: string,
  patch: Partial<{
    title: string;
    description: string | null;
    instructions: string | null;
    logo: string | null;
    config: CatalogConfig;
    credentialMode: CredentialMode;
    enabled: boolean;
    allowedTools: string[] | null;
    approvalPolicy: ApprovalPolicy;
    proxyMode: ProxyMode;
    proxyId: string | null;
  }>
) => {
  const { db } = getDb();
  await db.update(catalogItems).set(patch).where(eq(catalogItems.id, id));
  await configChanged({ catalogId: id });
};

export const deleteCatalogItem = async (id: string) => {
  const { db } = getDb();
  const users = await db
    .select({ id: connections.id })
    .from(connections)
    .where(eq(connections.catalogId, id));
  const [gone] = await db
    .delete(catalogItems)
    .where(eq(catalogItems.id, id))
    .returning({ specId: catalogItems.specId });
  await removeSecrets({ id, type: "catalog_item" });
  await Promise.all(
    users.map((c) => removeSecrets({ id: c.id, type: "connection" }))
  );
  if (gone?.specId) {
    await forgetSpec(gone.specId);
  }
  await configChanged({ catalogId: id });
};

/** An API's first description: its operations as the item's tools, reads free and everything else asking. */
export const apiItemFields = (spec: ApiSpec) => ({
  approvalPolicy: approvalsFor(spec.operations, null),
  specId: spec.id,
  tools: catalogToolsOf(spec.operations),
});

/**
 * An API takes another description (a new version, by its link or a file): the admin's choices for the operations it
 * keeps stay, a new operation is hidden until the admin opens it, a gone one is forgotten. The old description goes
 * when no item uses it.
 */
export const setItemSpec = async (
  item: CatalogItem,
  spec: ApiSpec,
  specUrl: string | null
) => {
  const names = new Set(item.tools.map((t) => t.name));
  const kept = new Set(spec.operations.map((op) => op.name));
  const { db } = getDb();
  await db
    .update(catalogItems)
    .set({
      allowedTools: item.allowedTools?.filter((n) => kept.has(n)) ?? null,
      approvalPolicy: approvalsFor(spec.operations, {
        names,
        policy: item.approvalPolicy,
      }),
      config: {
        ...item.config,
        specUrl: specUrl ?? undefined,
      },
      specId: spec.id,
      tools: catalogToolsOf(spec.operations),
    })
    .where(eq(catalogItems.id, item.id));
  if (item.specId && item.specId !== spec.id) {
    await forgetSpec(item.specId);
  }
  await configChanged({ catalogId: item.id });
};

/** The users picked for a server whose access is `selected`. */
export const listCatalogAccess = async (id: string) => {
  const { db } = getDb();
  const rows = await db
    .select({ userId: catalogAccess.userId })
    .from(catalogAccess)
    .where(eq(catalogAccess.catalogId, id));
  return rows.map((r) => r.userId);
};

/** Who gets a server's tools: everyone, or the users picked (the list is kept as given). */
export const setCatalogAccess = async (
  id: string,
  access: CatalogAccessMode,
  userIds: string[]
) => {
  const { db } = getDb();
  await db.transaction(async (tx) => {
    await tx
      .update(catalogItems)
      .set({ access })
      .where(eq(catalogItems.id, id));
    await tx.delete(catalogAccess).where(eq(catalogAccess.catalogId, id));
    const unique = [...new Set(userIds)];
    if (unique.length > 0) {
      await tx
        .insert(catalogAccess)
        .values(unique.map((userId) => ({ catalogId: id, userId })));
    }
  });
  await configChanged({ catalogId: id });
};

/** The owner whose credentials are set or checked by `userId` for this item: shared, or their own connection. */
const credentialOwner = async (
  item: CatalogItem,
  userId: string,
  { create = false } = {}
): Promise<Owner | null> => {
  const owner = await ownerFor(item, userId);
  if (owner || !create) {
    return owner;
  }
  const { db } = getDb();
  const [connection] = await db
    .insert(connections)
    .values({ catalogId: item.id, userId })
    .onConflictDoNothing()
    .returning({ id: connections.id });
  return connection
    ? { id: connection.id, type: "connection" }
    : ownerFor(item, userId);
};

/**
 * A secret as it is kept, or null when it cannot be one: a key in the address is its part after the API's base (the
 * whole address may be pasted); anything else as given.
 */
export const secretOf = (item: CatalogItem, value: string) =>
  item.config.auth === "path" ? pathSecretOf(item.config.url, value) : value;

/**
 * A token (Bearer), a header's or a query parameter's value, a key in the address or a password — shared by the
 * admin, or a user's own for a per-user server. A user's own login and password are kept together (each user has
 * their login); a shared login lives in the config.
 */
export const setCatalogToken = async (
  item: CatalogItem,
  userId: string,
  value: string,
  username?: string
) => {
  const kept = secretOf(item, value);
  if (kept === null) {
    throw new Error("not a key in the API's address");
  }
  const owner = await credentialOwner(item, userId, { create: true });
  if (!owner) {
    throw new Error("no owner for the credentials");
  }
  const secret =
    item.config.auth === "basic" && owner.type === "connection"
      ? `${username ?? item.config.username ?? ""}:${kept}`
      : kept;
  await setSecret(owner, "token", secret, {
    password: item.config.auth === "basic",
  });
  await configChanged({ catalogId: item.id });
};

export interface CatalogCredentials {
  saved: boolean;
  hint: string | null;
  username: string;
}

/**
 * What the server's page shows of the one account for everyone: whether it is saved, a token's hint, the login.
 * A password shows only that it is saved. Each user's own credentials are not shown here.
 */
export const catalogCredentials = async (
  item: CatalogItem
): Promise<CatalogCredentials> => {
  if (item.credentialMode !== "shared") {
    return { hint: null, saved: false, username: "" };
  }
  const hints = await listSecretHints({ id: item.id, type: "catalog_item" });
  const token = hints.find((h) => h.purpose === "token");
  return {
    hint: token && item.config.auth !== "basic" ? token.hint : null,
    saved: Boolean(token),
    username: item.config.username ?? "",
  };
};

export interface MyCredential {
  hint: string | null;
  login: string | null;
}

/** A user's own connection to a per-user server, or none. */
const myOwner = (item: CatalogItem, userId: string) =>
  item.credentialMode === "per_user"
    ? ownerFor(item, userId)
    : Promise.resolve(null);

/**
 * What a user's own page shows of their connection: a token's hint, or for basic auth the login — read from the
 * secret that keeps it with the password. The password never leaves this function.
 */
export const myCredential = async (
  item: CatalogItem,
  userId: string
): Promise<MyCredential> => {
  const owner = await myOwner(item, userId);
  if (!owner) {
    return { hint: null, login: null };
  }
  if (item.config.auth === "basic") {
    const login = await withSecret(owner, "token", (value) =>
      value.slice(0, Math.max(value.indexOf(":"), 0))
    );
    return { hint: null, login };
  }
  const hints = await listSecretHints(owner);
  return {
    hint: hints.find((h) => h.purpose === "token")?.hint ?? null,
    login: null,
  };
};

/** A user's own login changes alone: the saved password stays with it. */
export const setMyLogin = async (
  item: CatalogItem,
  userId: string,
  login: string
) => {
  const owner = await myOwner(item, userId);
  const password = owner
    ? await withSecret(owner, "token", (value) =>
        value.slice(value.indexOf(":") + 1)
      )
    : null;
  if (!owner || password === null) {
    throw new Error("no saved password to keep");
  }
  await setSecret(owner, "token", `${login}:${password}`, { password: true });
  await configChanged({ catalogId: item.id });
};

/** A user leaves a server: their connection and every secret of it (OAuth tokens too) go; their clients close. */
export const disconnectMine = async (item: CatalogItem, userId: string) => {
  const owner = await myOwner(item, userId);
  if (!owner) {
    return;
  }
  await removeSecrets(owner);
  await getDb().db.delete(connections).where(eq(connections.id, owner.id));
  await configChanged({ catalogId: item.id });
};

/**
 * Connects and lists the tools, keeping what it found on the item. For OAuth without tokens yet, the answer
 * carries the provider's sign-in page: the UI opens it, the callback finishes the sign-in (`finishOAuth`).
 */
export const checkCatalogItem = async (
  item: CatalogItem,
  userId: string,
  returnTo: string
) => {
  const owner = await credentialOwner(item, userId, {
    create: item.config.auth === "oauth",
  });
  if (!owner) {
    return {
      health: { checkedAt: new Date().toISOString(), state: "auth" as const },
      tools: item.tools,
    };
  }
  const api = item.type === "http_api";
  let result = api
    ? await checkApi(item, owner)
    : await checkServer(item, owner, { returnTo, userId });
  // An address that moves on its own host (`/mcp` → `/mcp/`) is corrected once, then checked again.
  if (!api && result.health.state === "error") {
    const moved = await redirectTarget(item).catch(() => null);
    if (moved && moved !== item.config.url) {
      const config = { ...item.config, url: moved };
      await updateCatalogItem(item.id, { config });
      result = await checkServer({ ...item, config }, owner, {
        returnTo,
        userId,
      });
    }
  }
  const { db } = getDb();
  await db
    .update(catalogItems)
    .set({
      health: result.health,
      // An API's operations come from its description, whatever the check found.
      ...(result.health.state === "ok" || api ? { tools: result.tools } : {}),
    })
    .where(eq(catalogItems.id, item.id));
  if (owner.type === "connection") {
    await db
      .update(connections)
      .set(
        result.health.state === "ok"
          ? { lastError: null, status: "active" }
          : {
              lastError: result.health.error ?? null,
              // «Sign in again» is OAuth's; a refused token or password is an error to fix.
              status:
                result.health.state === "auth" && item.config.auth === "oauth"
                  ? "needs_reauth"
                  : "error",
            }
      )
      .where(eq(connections.id, owner.id));
  }
  await configChanged({ catalogId: item.id });
  return result;
};

/**
 * A user signs in to a per-user OAuth server on demand — the first time, or «войти заново»: the provider's page, even
 * while their saved tokens still work. Nothing is written until the callback: tokens that work stay, so a sign-in
 * left half-way loses nothing. A connection made just now waits as «not signed in yet».
 */
export const startMySignIn = async (
  item: CatalogItem,
  userId: string,
  returnTo: string
): Promise<
  { state: "ok" } | { state: "signIn"; url: string } | { state: "error" }
> => {
  const existing = await myOwner(item, userId);
  const owner =
    existing ?? (await credentialOwner(item, userId, { create: true }));
  if (!owner) {
    return { state: "error" };
  }
  if (!existing) {
    await getDb()
      .db.update(connections)
      .set({ status: "needs_reauth" })
      .where(eq(connections.id, owner.id));
  }
  const result = await checkServer(
    item,
    owner,
    { returnTo, userId },
    { fresh: true }
  );
  if (result.authorizationUrl) {
    return { state: "signIn", url: result.authorizationUrl };
  }
  return result.health.state === "ok" ? { state: "ok" } : { state: "error" };
};

/** The catalog item a flow signs in to: its own row, or the item of the connection it signs in for. */
const catalogIdOfFlow = async (flow: {
  ownerType: "catalog_item" | "connection";
  ownerId: string;
}) => {
  if (flow.ownerType === "catalog_item") {
    return flow.ownerId;
  }
  const { db } = getDb();
  const [connection] = await db
    .select({ catalogId: connections.catalogId })
    .from(connections)
    .where(eq(connections.id, flow.ownerId))
    .limit(1);
  return connection?.catalogId;
};

/**
 * Signs out of a server's OAuth: the owner's tokens go (the registered client stays, so signing in again is quick),
 * the server now wants a sign-in, and its clients reconnect everywhere.
 */
export const signOutCatalogItem = async (item: CatalogItem, userId: string) => {
  const owner = await ownerFor(item, userId);
  if (!owner) {
    return;
  }
  await removeSecret(owner, "oauth_tokens");
  await removeSecret(owner, "oauth_verifier");
  const { db } = getDb();
  const health = {
    checkedAt: new Date().toISOString(),
    state: "auth" as const,
  };
  await (owner.type === "connection"
    ? db
        .update(connections)
        .set({ status: "needs_reauth" })
        .where(eq(connections.id, owner.id))
    : db
        .update(catalogItems)
        .set({ health })
        .where(eq(catalogItems.id, item.id)));
  if (owner.type === "connection") {
    await db
      .update(catalogItems)
      .set({ health })
      .where(eq(catalogItems.id, item.id));
  }
  await configChanged({ catalogId: item.id });
};

/** A sign-in that never came back is forgotten after an hour. */
const FLOW_TTL = sql`now() - interval '1 hour'`;

/**
 * The OAuth callback: the state names the flow, the code is traded for tokens (kept as the owner's secrets).
 * Returns the server and where to send the user, or null for a state that is unknown, stale or someone else's.
 */
export const finishOAuth = async (input: {
  state: string;
  code: string;
  userId: string;
  issuer?: string;
}) => {
  const { db } = getDb();
  await db.delete(oauthFlows).where(lt(oauthFlows.createdAt, FLOW_TTL));
  const [flow] = await db
    .delete(oauthFlows)
    .where(
      and(
        eq(oauthFlows.state, input.state),
        eq(oauthFlows.userId, input.userId)
      )
    )
    .returning();
  if (!flow) {
    return null;
  }
  const catalogId = await catalogIdOfFlow(flow);
  const item = catalogId ? await getCatalogItem(catalogId) : null;
  if (!item) {
    return null;
  }
  const owner: Owner = { id: flow.ownerId, type: flow.ownerType };
  const result = await auth(
    new StoredOAuth(owner, { callbackState: input.state }),
    {
      authorizationCode: input.code,
      callbackIssuer: input.issuer,
      callbackState: input.state,
      fetchFn: await fetchFor(
        { mode: item.proxyMode, proxyId: item.proxyId },
        item.config.url
      ),
      scope: item.config.scope,
      serverUrl: item.config.url,
    }
  );
  if (result !== "AUTHORIZED") {
    return null;
  }
  await checkCatalogItem(item, input.userId, flow.returnTo);
  return { catalogId: item.id, returnTo: flow.returnTo };
};
