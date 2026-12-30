import "server-only";
import type { ApiOperation } from "@metobe/contracts/api-specs";
import type {
  ApprovalPolicy,
  CatalogConfig,
  CatalogTool,
  ToolApproval,
} from "@metobe/contracts/catalog";
import type { CatalogItem } from "@metobe/db/schema/catalog";
import { dynamicTool, jsonSchema } from "ai";
import type { JSONSchema7, ToolSet } from "ai";

import { callOperation } from "./api-call";
import type { ApiAuth, ApiResult, CallTarget } from "./api-call";
import { getSpec } from "./api-specs";
import type { ServerCheck } from "./mcp";
import { fetchFor } from "./net";
import { withSecret } from "./secrets";
import type { Owner } from "./secrets";

// An API of the catalog in a chat (ARCH §17.8): its description's operations as tools, called by our code with the
// owner's key — shared, or the user's own — through the routes of §18. Calls to one API by one owner go two at a
// time: services count requests per key and refuse a burst.

/** How the key of an owner reaches the API; null — there is none to send yet. */
const authFor = async (
  config: CatalogConfig,
  owner: Owner
): Promise<ApiAuth | null> => {
  if (config.auth === "none") {
    return { kind: "none" };
  }
  const value = await withSecret(owner, "token", (v) => v);
  if (!value) {
    return null;
  }
  switch (config.auth) {
    case "bearer": {
      return { kind: "bearer", token: value };
    }
    case "header": {
      return { kind: "header", name: config.headerName ?? "X-API-Key", value };
    }
    case "query": {
      return { kind: "query", name: config.queryName ?? "api_key", value };
    }
    case "basic": {
      // A user's own connection keeps its login with the password; a shared one's login is in the config.
      return {
        kind: "basic",
        pair:
          owner.type === "connection"
            ? value
            : `${config.username ?? ""}:${value}`,
      };
    }
    case "path": {
      return { kind: "path", segment: value };
    }
    default: {
      return null;
    }
  }
};

/** An operation without the parameter the key goes in, when the description lists it as an ordinary one. */
const withoutKey = (op: ApiOperation, config: CatalogConfig): ApiOperation => {
  const takes = (p: ApiOperation["params"][number]) =>
    (config.auth === "header" &&
      p.in === "header" &&
      p.name.toLowerCase() === (config.headerName ?? "").toLowerCase()) ||
    (config.auth === "query" &&
      p.in === "query" &&
      p.name === config.queryName);
  const dropped = op.params.filter(takes).map((p) => p.key);
  if (dropped.length === 0) {
    return op;
  }
  const {
    properties = {},
    required = [],
    ...schema
  } = op.inputSchema as {
    properties?: Record<string, unknown>;
    required?: string[];
  };
  const left = required.filter((k) => !dropped.includes(k));
  return {
    ...op,
    inputSchema: {
      ...schema,
      properties: Object.fromEntries(
        Object.entries(properties).filter(([k]) => !dropped.includes(k))
      ),
      ...(left.length > 0 ? { required: left } : {}),
    },
    params: op.params.filter((p) => !takes(p)),
  };
};

/** Requests in flight per API and owner, and who waits for a turn. */
const PER_OWNER = 2;
const running = new Map<string, { active: number; queue: (() => void)[] }>();

/** The one that finishes hands its turn to the first in the queue: no one slips in between. */
const handOver = (
  key: string,
  own: { active: number; queue: (() => void)[] }
) => {
  const waiting = own.queue.shift();
  if (waiting) {
    waiting();
    return;
  }
  own.active -= 1;
  if (own.active === 0 && running.get(key) === own) {
    running.delete(key);
  }
};

const inTurn = async <T>(key: string, run: () => Promise<T>): Promise<T> => {
  let own = running.get(key);
  if (!own) {
    own = { active: 0, queue: [] };
    running.set(key, own);
  }
  const slot = own;
  if (slot.active < PER_OWNER) {
    slot.active += 1;
  } else {
    // oxlint-disable-next-line promise/avoid-new -- a turn in the queue is a promise the one before resolves
    await new Promise<void>((resolve) => {
      slot.queue.push(resolve);
    });
  }
  try {
    return await run();
  } finally {
    handOver(key, slot);
  }
};

const noKey: ApiResult = {
  content: [
    {
      text: "No key for this API is saved: the user connects it in the settings («Подключения»).",
      type: "text",
    },
  ],
  isError: true,
};

/** The operations of an API's description, as the item's tools: what the description says, the key left out. */
const operationsOf = async (item: CatalogItem) => {
  const spec = item.specId ? await getSpec(item.specId) : null;
  if (!spec) {
    throw new Error(`the description of ${item.key} is gone`);
  }
  return spec.operations.map((op) => withoutKey(op, item.config));
};

/**
 * The tools of an API for an owner, by operation name: each calls the API with the owner's key, read at the call.
 * A refused key (401) is reported to `onRefused`, so the settings show the connection as not working.
 */
export const apiTools = async (
  item: CatalogItem,
  owner: Owner,
  onRefused: (error: Error) => Promise<void>
): Promise<ToolSet> => {
  const operations = await operationsOf(item);
  const fetch = await fetchFor(
    { mode: item.proxyMode, proxyId: item.proxyId },
    item.config.url
  );
  const turn = `${item.id}:${owner.type}:${owner.id}`;
  const tools: ToolSet = {};
  for (const op of operations) {
    tools[op.name] = dynamicTool({
      description: op.description,
      execute: async (input, { abortSignal }) => {
        const auth = await authFor(item.config, owner);
        if (!auth) {
          return noKey;
        }
        const target: CallTarget = { auth, base: item.config.url, fetch };
        const { status, ...result } = await inTurn(turn, () =>
          callOperation(op, input, target, { abortSignal })
        );
        if (status === 401) {
          await onRefused(new Error(`${item.title}: HTTP 401`)).catch(
            (error: unknown) =>
              console.error("api: could not note a refusal", item.key, error)
          );
        }
        return result;
      },
      inputSchema: jsonSchema(op.inputSchema as JSONSchema7),
      ...(op.title ? { title: op.title } : {}),
    });
  }
  return tools;
};

/** An operation's line in the admin's list: its description without the title it starts with — the row shows it. */
const listedDescription = (op: ApiOperation) =>
  op.title && op.description.startsWith(`${op.title}\n\n`)
    ? op.description.slice(op.title.length + 2)
    : op.description;

/** The item's tools for the admin's list: what each operation is, from the description. */
export const catalogToolsOf = (operations: ApiOperation[]): CatalogTool[] =>
  operations.map((op) => ({
    description: listedDescription(op),
    destructive: op.destructive,
    name: op.name,
    readOnly: op.readOnly,
    ...(op.title ? { title: op.title } : {}),
  }));

/**
 * «Ask first?» for every operation: what the admin chose stays; a new one of a description taken again is hidden
 * until the admin opens it; on the first description reads go freely, everything else asks.
 */
export const approvalsFor = (
  operations: ApiOperation[],
  previous: { policy: ApprovalPolicy; names: Set<string> } | null
): ApprovalPolicy =>
  Object.fromEntries(
    operations.map((op): [string, ToolApproval] => {
      const kept = previous?.policy[op.name];
      if (kept && previous?.names.has(op.name)) {
        return [op.name, kept];
      }
      if (previous) {
        return [op.name, "deny"];
      }
      return [op.name, op.readOnly ? "auto" : "ask"];
    })
  );

/** A read that needs nothing, to see that the key works: one about the caller or the service first. */
const probeOf = (operations: ApiOperation[]) => {
  const free = operations.filter(
    (op) =>
      op.readOnly && !op.body?.required && op.params.every((p) => !p.required)
  );
  const telling =
    /(?:^|_)(?:me|current|whoami|profile|user|account|ping|health|status|info|version)(?:_|$)/u;
  return (
    free.find((op) => telling.test(op.name)) ??
    // oxlint-disable-next-line unicorn/no-array-sort -- a fresh array; toSorted is past the ES2022 target
    [...free].sort((a, b) => a.path.length - b.path.length)[0]
  );
};

/** The base address itself, when no operation can be called without input. */
const ROOT: ApiOperation = {
  description: "",
  destructive: false,
  inputSchema: { type: "object" },
  method: "get",
  name: "root",
  params: [],
  path: "/",
  readOnly: true,
};

/**
 * Checks an API with an owner's key: a read that needs nothing — the key is refused (401/403), the address is wrong
 * (404, no answer) or it works. Without such a read, the base address answering at all is enough.
 */
export const checkApi = async (
  item: CatalogItem,
  owner: Owner
): Promise<ServerCheck> => {
  const checkedAt = new Date().toISOString();
  const operations = await operationsOf(item);
  const tools = catalogToolsOf(operations);
  const auth = await authFor(item.config, owner);
  if (!auth) {
    return { health: { checkedAt, state: "auth" }, tools };
  }
  const probe = probeOf(operations);
  const fetch = await fetchFor(
    { mode: item.proxyMode, proxyId: item.proxyId },
    item.config.url
  );
  const result = await callOperation(
    probe ?? ROOT,
    {},
    {
      auth,
      base: item.config.url,
      fetch,
    }
  );
  const { status } = result;
  if (status === 401 || status === 403) {
    return { health: { checkedAt, state: "auth" }, tools };
  }
  // A read refused for its input still went through with the key; a missing one means a wrong address — unless it
  // was the base address itself, which many APIs do not serve.
  const works =
    status !== undefined && status < 500 && (status !== 404 || !probe);
  if (works) {
    return { health: { checkedAt, state: "ok" }, tools };
  }
  return {
    health: {
      checkedAt,
      error: (result.content[0]?.text ?? "").slice(0, 300),
      state: "error",
    },
    tools,
  };
};
