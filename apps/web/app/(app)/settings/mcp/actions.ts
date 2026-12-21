"use server";

import type { ApiSpecError, ApiSpecSummary } from "@metobe/contracts/api-specs";
import {
  CATALOG_INSTRUCTIONS_MAX,
  apiAuthKinds,
  authKindsOf,
  catalogAccessModes,
  catalogConfigSchema,
  catalogKeySchema,
  catalogLogoSchema,
  credentialModes,
  mcpAuthKinds,
  mcpTransports,
  queryNameSchema,
  toolApprovals,
} from "@metobe/contracts/catalog";
import { SpecError } from "@metobe/core/api-spec";
import {
  fetchSpecText,
  getSpec,
  importSpec,
  specSummary,
} from "@metobe/core/api-specs";
import {
  apiItemFields,
  checkCatalogItem,
  createCatalogItem,
  deleteCatalogItem,
  getCatalogItem,
  listCatalog,
  secretOf,
  setCatalogAccess,
  setCatalogToken,
  setItemSpec,
  signOutCatalogItem,
  updateCatalogItem,
} from "@metobe/core/catalog";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { OAUTH_POPUP_RETURN } from "@/lib/oauth-window";
import { getSettingsViewer } from "@/lib/settings-access";

// MCP servers and APIs of the catalog (M4, ARCH §17.8): admins only; every change refreshes the settings layout
// (the sidebar's rows).

const requireAdmin = async () => {
  const { admin, user } = await getSettingsViewer();
  if (!admin || !user) {
    throw new Error("forbidden");
  }
  return user;
};

const idSchema = z.uuid();
const refresh = () => revalidatePath("/settings", "layout");

const itemOf = async (id: string) => {
  const item = await getCatalogItem(idSchema.parse(id));
  if (!item) {
    throw new Error("not found");
  }
  return item;
};

const slug = (value: string) =>
  value
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "_")
    .replaceAll(/^_+|_+$/gu, "")
    .replace(/^(?=\d)/u, "m")
    .slice(0, 20);

/** A tool prefix: latin from the title, else the server's name (`github` of api.github.com); unique in the catalog. */
const keyFor = async (title: string, url: string) => {
  const labels = new URL(url).hostname.split(".");
  const base =
    [slug(title), slug(labels.at(-2) ?? labels[0] ?? "")].find(
      (x) => catalogKeySchema.safeParse(x).success
    ) ?? "mcp";
  const catalog = await listCatalog();
  const taken = new Set(catalog.map((x) => x.key));
  let key = base;
  for (let n = 2; taken.has(key); n += 1) {
    key = `${base.slice(0, 20)}_${n}`;
  }
  return key;
};

export type CreateResult = { ok: true; id: string } | { ok: false };

export const create = async (input: {
  title: string;
  url: string;
  auth: string;
  credentialMode: string;
}): Promise<CreateResult> => {
  await requireAdmin();
  const title = z.string().trim().min(1).max(100).safeParse(input.title);
  const config = catalogConfigSchema.safeParse({
    auth: z.enum(mcpAuthKinds).safeParse(input.auth).data,
    headerName: input.auth === "header" ? "X-API-Key" : undefined,
    transport: "http",
    url: input.url.trim(),
  });
  if (!title.success || !config.success) {
    return { ok: false };
  }
  const item = await createCatalogItem({
    config: config.data,
    credentialMode: z.enum(credentialModes).parse(input.credentialMode),
    key: await keyFor(title.data, config.data.url),
    title: title.data,
  });
  refresh();
  return { id: item.id, ok: true };
};

export type SpecResult =
  | { ok: true; spec: ApiSpecSummary; specUrl: string | null }
  | { ok: false; error: ApiSpecError };

const specFailure = (error: unknown): SpecResult => {
  if (error instanceof SpecError) {
    return { error: error.code, ok: false };
  }
  console.error("api: a description could not be taken", error);
  return { error: "fetch", ok: false };
};

const linkSchema = z.url({ protocol: /^https?$/u }).max(2000);

/** An API's description by link: taken (or found — the same content is one) and summed up for the form. */
export const loadSpec = async (url: string): Promise<SpecResult> => {
  const user = await requireAdmin();
  const link = linkSchema.safeParse(url.trim());
  if (!link.success) {
    return { error: "fetch", ok: false };
  }
  try {
    const spec = await importSpec(await fetchSpecText(link.data), user.id);
    return { ok: true, spec: specSummary(spec, link.data), specUrl: link.data };
  } catch (error) {
    return specFailure(error);
  }
};

/**
 * A new API: its description (taken already), its base address and how it signs in. Its operations are its tools —
 * reads go freely, everything else asks first; its page opens next — the key, the check.
 */
export const createApi = async (input: {
  specId: string;
  specUrl: string | null;
  title: string;
  url: string;
  auth: string;
  credentialMode: string;
}): Promise<CreateResult> => {
  await requireAdmin();
  const spec = await getSpec(idSchema.parse(input.specId));
  const title = z.string().trim().min(1).max(100).safeParse(input.title);
  const auth = z.enum(apiAuthKinds).safeParse(input.auth);
  if (!spec || !title.success || !auth.success) {
    return { ok: false };
  }
  // A header's or a parameter's name as the description gives it, when it says that way to sign in.
  const config = catalogConfigSchema.safeParse({
    auth: auth.data,
    headerName:
      auth.data === "header"
        ? (spec.auth?.headerName ?? "X-API-Key")
        : undefined,
    // How to get the key, when the description says how and a key is what the admin chose.
    help: auth.data === "none" ? undefined : spec.auth?.help,
    helpUrl: auth.data === "none" ? undefined : spec.auth?.helpUrl,
    queryName:
      auth.data === "query" ? (spec.auth?.queryName ?? "api_key") : undefined,
    specUrl: input.specUrl ?? undefined,
    url: input.url.trim().replace(/\/+$/u, ""),
  });
  if (!config.success) {
    return { ok: false };
  }
  const item = await createCatalogItem({
    ...apiItemFields(spec),
    config: config.data,
    credentialMode:
      auth.data === "none"
        ? "shared"
        : z.enum(credentialModes).parse(input.credentialMode),
    key: await keyFor(title.data, config.data.url),
    title: title.data,
    type: "http_api",
  });
  refresh();
  return { id: item.id, ok: true };
};

/**
 * An API takes another description: by its link again (`refresh`), a new link, or a file taken already. The admin's
 * choices for the operations it keeps stay; a new operation is hidden until the admin opens it.
 */
export const replaceSpec = async (
  id: string,
  next: { specId: string; specUrl: string | null } | "refresh"
): Promise<SpecResult> => {
  const user = await requireAdmin();
  const item = await itemOf(id);
  if (item.type !== "http_api") {
    return { error: "not_openapi", ok: false };
  }
  try {
    let specUrl: string | null;
    let spec;
    if (next === "refresh") {
      specUrl = item.config.specUrl ?? null;
      if (!specUrl) {
        return { error: "fetch", ok: false };
      }
      spec = await importSpec(await fetchSpecText(specUrl), user.id);
    } else {
      specUrl = next.specUrl ? linkSchema.parse(next.specUrl) : null;
      spec = await getSpec(idSchema.parse(next.specId));
    }
    if (!spec) {
      return { error: "fetch", ok: false };
    }
    await setItemSpec(item, spec, specUrl);
    refresh();
    return { ok: true, spec: specSummary(spec, specUrl ?? undefined), specUrl };
  } catch (error) {
    return specFailure(error);
  }
};

export const rename = async (id: string, title: string) => {
  await requireAdmin();
  await updateCatalogItem(idSchema.parse(id), {
    title: z.string().trim().min(1).max(100).parse(title),
  });
  refresh();
};

/** What the service is for, for the model; empty clears it. */
export const setDescription = async (id: string, description: string) => {
  await requireAdmin();
  const text = z.string().trim().max(500).parse(description);
  await updateCatalogItem(idSchema.parse(id), { description: text || null });
  refresh();
};

/** How to work with the service, for the model only — users never see it; empty clears it. */
export const setInstructions = async (id: string, instructions: string) => {
  await requireAdmin();
  const text = z
    .string()
    .trim()
    .max(CATALOG_INSTRUCTIONS_MAX)
    .parse(instructions);
  await updateCatalogItem(idSchema.parse(id), { instructions: text || null });
  refresh();
};

export const setEnabled = async (id: string, enabled: boolean) => {
  await requireAdmin();
  await updateCatalogItem(idSchema.parse(id), { enabled: Boolean(enabled) });
  refresh();
};

/** The server itself: its address, transport and how it authenticates. */
export const setServer = async (
  id: string,
  patch: {
    url?: string;
    transport?: string;
    auth?: string;
    headerName?: string;
    queryName?: string;
    username?: string;
  }
): Promise<{ ok: boolean }> => {
  await requireAdmin();
  const item = await itemOf(id);
  const api = item.type === "http_api";
  if (
    (patch.auth && !authKindsOf(item.type).includes(patch.auth as never)) ||
    (api && patch.transport) ||
    (patch.queryName !== undefined &&
      !queryNameSchema.safeParse(patch.queryName).success)
  ) {
    return { ok: false };
  }
  const config = catalogConfigSchema.safeParse({
    ...item.config,
    ...patch,
    ...(patch.transport
      ? { transport: z.enum(mcpTransports).parse(patch.transport) }
      : {}),
    // An API's base is kept without its last slash: operations' paths start with one.
    ...(api && patch.url ? { url: patch.url.trim().replace(/\/+$/u, "") } : {}),
  });
  if (!config.success) {
    return { ok: false };
  }
  await updateCatalogItem(item.id, { config: config.data });
  refresh();
  return { ok: true };
};

export const setMode = async (id: string, mode: string) => {
  await requireAdmin();
  await updateCatalogItem(idSchema.parse(id), {
    credentialMode: z.enum(credentialModes).parse(mode),
  });
  refresh();
};

/**
 * The one account for everyone: its token, a header's value, or a login with its password — an empty secret keeps
 * the saved one, so a login can change alone. Each user's own credentials are theirs, entered where they connect.
 */
export const setToken = async (
  id: string,
  value: string,
  username?: string
): Promise<{ ok: boolean }> => {
  const user = await requireAdmin();
  const item = await itemOf(id);
  const secret = z.string().trim().max(4000).safeParse(value);
  // A colon ends the login in basic auth, so a login cannot hold one.
  const login = z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[^:]*$/u)
    .safeParse(username ?? "");
  const basic = item.config.auth === "basic";
  if (
    item.credentialMode !== "shared" ||
    !secret.success ||
    (basic && !login.success) ||
    (secret.data && secretOf(item, secret.data) === null)
  ) {
    return { ok: false };
  }
  if (basic && login.data !== item.config.username) {
    await updateCatalogItem(item.id, {
      config: { ...item.config, username: login.data },
    });
  }
  if (secret.data) {
    await setCatalogToken(item, user.id, secret.data);
  }
  refresh();
  return { ok: true };
};

/** Connects and lists the tools; for OAuth not signed in yet, the provider's page to open. */
export const check = async (id: string, returnTo?: string) => {
  const user = await requireAdmin();
  const item = await itemOf(id);
  // After an OAuth sign-in: back to the window's relay or to a page of this app — never an address from outside.
  const back =
    returnTo === OAUTH_POPUP_RETURN || /^\/(?![/\\])/u.test(returnTo ?? "")
      ? (returnTo as string)
      : `/settings/mcp/${item.id}`;
  const result = await checkCatalogItem(item, user.id, back);
  refresh();
  return {
    authorizationUrl: result.authorizationUrl,
    state: result.health.state,
  };
};

/** One policy for several tools at once (a single tool is a list of one). */
export const setApprovals = async (
  id: string,
  tools: string[],
  approval: string
) => {
  await requireAdmin();
  const item = await itemOf(id);
  const value = z.enum(toolApprovals).parse(approval);
  const names = z.array(z.string().min(1).max(200)).max(3000).parse(tools);
  await updateCatalogItem(item.id, {
    approvalPolicy: {
      ...item.approvalPolicy,
      ...Object.fromEntries(names.map((n) => [n, value])),
    },
  });
  refresh();
};

export const remove = async (id: string) => {
  await requireAdmin();
  await deleteCatalogItem(idSchema.parse(id));
  refresh();
};

/** An optional picture, already resized in the browser; null takes it away. */
export const setLogo = async (id: string, logo: string | null) => {
  await requireAdmin();
  await updateCatalogItem(idSchema.parse(id), {
    logo: logo === null ? null : catalogLogoSchema.parse(logo),
  });
  refresh();
};

/** Who gets the server's tools: everyone, or the users picked. */
export const setAccess = async (
  id: string,
  access: string,
  userIds: string[]
) => {
  await requireAdmin();
  await setCatalogAccess(
    idSchema.parse(id),
    z.enum(catalogAccessModes).parse(access),
    z.array(z.string().min(1).max(100)).max(1000).parse(userIds)
  );
  refresh();
};

/** Out of the server's OAuth: shared tokens, or the admin's own for a per-user server. */
export const signOut = async (id: string) => {
  const user = await requireAdmin();
  await signOutCatalogItem(await itemOf(id), user.id);
  refresh();
};
