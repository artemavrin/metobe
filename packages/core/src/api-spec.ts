import { createHash } from "node:crypto";

import type {
  ApiAuthHint,
  ApiMethod,
  ApiOperation,
  ApiParam,
  ApiSpecError,
  ApiSpecWarning,
  ApiSpecWarningCode,
} from "@metobe/contracts/api-specs";
import { apiMethods } from "@metobe/contracts/api-specs";
import { apiAuthKinds } from "@metobe/contracts/catalog";
import { upgrade } from "@scalar/openapi-upgrader";
import { parse as parseYaml } from "yaml";

// An OpenAPI description compiled into operations (ARCH §17.8): Swagger 2.0 and OpenAPI 3.0 are brought to 3.1
// first, then every operation becomes a tool — its parameters and body as one JSON Schema with the description's
// local references inlined. Tolerant: what cannot be used is left out with a warning for the admin, not refused.

/** Bumped when the same description would compile differently. */
export const COMPILER_VERSION = 2;

/** More operations than this are left out. A big platform's description fits (Bitrix24's is over two thousand); the chat lends such tools on demand. */
const MAX_OPERATIONS = 3000;
/** A tool's name is at most 64 characters; the item's key (up to 24) and `_` come first. */
const NAME_MAX = 39;
const DESCRIPTION_MAX = 1000;
const TITLE_MAX = 120;
/** Per operation: schema nodes inlined and nesting, past which a part of the input is «any value». */
const SCHEMA_NODES_MAX = 1500;
const SCHEMA_DEPTH_MAX = 24;
/** Examples longer than this are dropped: they cost the model more than they tell it. */
const EXAMPLES_MAX = 300;
const WARNINGS_MAX = 100;

export class SpecError extends Error {
  override readonly name = "SpecError";
  readonly code: ApiSpecError;
  constructor(code: ApiSpecError) {
    super(code);
    this.code = code;
  }
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A description's text, JSON or YAML, as a value. */
export const parseSpecText = (text: string): unknown => {
  const trimmed = text.replace(/^\uFEFF/u, "").trim();
  try {
    return trimmed.startsWith("{") ? JSON.parse(trimmed) : parseYaml(trimmed);
  } catch {
    throw new SpecError("parse");
  }
};

/** JSON with keys sorted at every level: the same content in YAML or JSON, in any order, is the same text. */
const sortedKeys = (value: Json) => {
  const keys = Object.keys(value);
  // oxlint-disable-next-line unicorn/no-array-sort -- a fresh array; toSorted is past the ES2022 target
  keys.sort();
  return keys;
};

export const canonicalJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    isObject(v) ? Object.fromEntries(sortedKeys(v).map((k) => [k, v[k]])) : v
  );

export const hashOf = (canonical: string) =>
  createHash("sha256").update(canonical).digest("hex");

/** "2.0", "3.0.3", "3.1.0" — or null for anything that is not an OpenAPI description. */
export const openapiVersionOf = (doc: unknown): string | null => {
  if (!isObject(doc)) {
    return null;
  }
  if (doc.swagger === "2.0") {
    return "2.0";
  }
  return typeof doc.openapi === "string" && /^3\.[0-2]\./u.test(doc.openapi)
    ? doc.openapi
    : null;
};

const unescapePointer = (part: string) => {
  let decoded = part;
  try {
    decoded = decodeURIComponent(part);
  } catch {
    // Not percent-encoded after all.
  }
  return decoded.replaceAll("~1", "/").replaceAll("~0", "~");
};

/** What a local reference (`#/components/schemas/Pet`) points at; undefined for another file or nothing. */
const pointAt = (doc: Json, ref: string): unknown => {
  if (!ref.startsWith("#")) {
    return undefined;
  }
  let node: unknown = doc;
  for (const part of ref.slice(1).split("/").slice(1)) {
    if (isObject(node)) {
      node = node[unescapePointer(part)];
    } else if (Array.isArray(node)) {
      node = node[Number(unescapePointer(part))];
    } else {
      return undefined;
    }
  }
  return node;
};

interface Context {
  doc: Json;
  warnings: ApiSpecWarning[];
  warned: Set<string>;
}

const warn = (ctx: Context, code: ApiSpecWarningCode, where?: string) => {
  const key = `${code}:${where ?? ""}`;
  if (ctx.warned.has(key) || ctx.warnings.length >= WARNINGS_MAX) {
    return;
  }
  ctx.warned.add(key);
  ctx.warnings.push(where === undefined ? { code } : { code, where });
};

/** A parameter, a body or a path item behind its `$ref`s (a chain of them too); null when they lead nowhere. */
const follow = (ctx: Context, node: unknown): Json | null => {
  let current = node;
  for (let hops = 0; hops < 10; hops += 1) {
    if (!isObject(current)) {
      return null;
    }
    if (typeof current.$ref !== "string") {
      return current;
    }
    const ref = current.$ref;
    const target = pointAt(ctx.doc, ref);
    if (target === undefined) {
      warn(ctx, ref.startsWith("#") ? "broken_ref" : "external_ref", ref);
      return null;
    }
    current = target;
  }
  return null;
};

/** Keywords of a schema that hold a schema. */
const ONE_SCHEMA = new Set([
  "additionalItems",
  "additionalProperties",
  "contains",
  "else",
  "if",
  "items",
  "not",
  "propertyNames",
  "then",
  "unevaluatedItems",
  "unevaluatedProperties",
]);
/** Keywords that hold a list of schemas. */
const SCHEMA_LISTS = new Set(["allOf", "anyOf", "oneOf", "prefixItems"]);
/** Keywords that hold schemas by name. */
const SCHEMA_MAPS = new Set([
  "$defs",
  "definitions",
  "dependentSchemas",
  "patternProperties",
  "properties",
]);
/** What a tool's input does not need: OpenAPI's own words, ids, comments. */
const DROPPED = new Set([
  "$anchor",
  "$comment",
  "$dynamicAnchor",
  "$id",
  "$schema",
  "discriminator",
  "example",
  "externalDocs",
  "xml",
]);

/** An object's properties the API only writes (ids, dates of creation) are not part of a request. */
const withoutReadOnly = (schema: Json): Json => {
  if (!isObject(schema.properties)) {
    return schema;
  }
  const readOnly = Object.entries(schema.properties)
    .filter(([, v]) => isObject(v) && v.readOnly === true)
    .map(([k]) => k);
  if (readOnly.length === 0) {
    return schema;
  }
  const properties = Object.fromEntries(
    Object.entries(schema.properties).filter(([k]) => !readOnly.includes(k))
  );
  const required = Array.isArray(schema.required)
    ? schema.required.filter((k) => !readOnly.includes(k as string))
    : undefined;
  return {
    ...schema,
    properties,
    ...(required ? { required } : {}),
  };
};

interface Inline {
  ctx: Context;
  /** Nodes left for this operation. */
  budget: number;
  trimmed: boolean;
}

/**
 * A schema with its local references inlined: a reference inside itself (a tree of comments) and anything past the
 * budget become «any value»; a property only the API writes (`readOnly`) is not asked for.
 */
const inlineSchema = (
  state: Inline,
  node: unknown,
  stack: string[],
  depth: number
): unknown => {
  if (typeof node === "boolean") {
    return node;
  }
  if (!isObject(node)) {
    return {};
  }
  if (state.budget <= 0 || depth > SCHEMA_DEPTH_MAX) {
    state.trimmed = true;
    return {};
  }
  state.budget -= 1;
  if (typeof node.$ref === "string") {
    // oxlint-disable-next-line no-use-before-define -- the two call each other, down a schema's tree
    return inlineRef(state, node, stack, depth);
  }
  const out: Json = {};
  for (const [key, value] of Object.entries(node)) {
    const kept = DROPPED.has(key) || key.startsWith("x-") ? undefined : value;
    if (kept !== undefined) {
      // oxlint-disable-next-line no-use-before-define -- the two call each other, down a schema's tree
      const inlined = inlineKeyword(state, key, kept, stack, depth);
      if (inlined !== undefined) {
        out[key] = inlined;
      }
    }
  }
  return withoutReadOnly(out);
};

/** A reference: what it points at, with what stands beside it; one already being inlined above is «any value». */
const inlineRef = (
  state: Inline,
  node: Json,
  stack: string[],
  depth: number
): unknown => {
  const { $ref: ref, ...siblings } = node as Json & { $ref: string };
  if (stack.includes(ref)) {
    return typeof siblings.description === "string"
      ? { description: siblings.description }
      : {};
  }
  const target = pointAt(state.ctx.doc, ref);
  if (target === undefined) {
    warn(state.ctx, ref.startsWith("#") ? "broken_ref" : "external_ref", ref);
    return {};
  }
  const inner = inlineSchema(state, target, [...stack, ref], depth + 1);
  const own = inlineSchema(state, siblings, stack, depth + 1);
  return isObject(inner) && isObject(own) ? { ...inner, ...own } : inner;
};

/** A keyword of a schema: the schemas it holds inlined, long examples dropped (undefined), the rest as is. */
const inlineKeyword = (
  state: Inline,
  key: string,
  value: unknown,
  stack: string[],
  depth: number
): unknown => {
  const inline = (v: unknown) => inlineSchema(state, v, stack, depth + 1);
  if (ONE_SCHEMA.has(key)) {
    return Array.isArray(value) ? value.map(inline) : inline(value);
  }
  if (SCHEMA_LISTS.has(key) && Array.isArray(value)) {
    return value.map(inline);
  }
  if (SCHEMA_MAPS.has(key) && isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([name, v]) => [name, inline(v)])
    );
  }
  if (key === "examples" && JSON.stringify(value).length > EXAMPLES_MAX) {
    return undefined;
  }
  return value;
};

/** `getUserById` → `get_user_by_id`; `im.recent.list` → `im_recent_list`. */
const snake = (value: string) =>
  value
    .replaceAll(/(?<before>[a-z0-9])(?<after>[A-Z])/gu, "$<before>_$<after>")
    .replaceAll(/(?<before>[A-Z]+)(?<after>[A-Z][a-z])/gu, "$<before>_$<after>")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "_")
    .replaceAll(/^_+|_+$/gu, "");

const shortHash = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 6);

/** A tool's name for an operation: its operationId, else method and path; short, unique in the description. */
const nameFor = (
  op: Json,
  method: string,
  path: string,
  taken: Set<string>
) => {
  const id = typeof op.operationId === "string" ? snake(op.operationId) : "";
  let base = id || snake(`${method} ${path.replaceAll(/[{}]/gu, "")}`);
  if (!base) {
    base = method;
  }
  if (/^\d/u.test(base)) {
    base = `op_${base}`;
  }
  if (base.length > NAME_MAX) {
    base = `${base.slice(0, NAME_MAX - 7).replace(/_+$/u, "")}_${shortHash(base)}`;
  }
  let name = base;
  for (let n = 2; taken.has(name); n += 1) {
    const suffix = `_${n}`;
    name = `${base.slice(0, NAME_MAX - suffix.length)}${suffix}`;
  }
  taken.add(name);
  return name;
};

/** A property name safe for every model's tool schema (`filter[ID]` → `filter_ID`), unique in the input. */
const keyFor = (name: string, place: string, taken: Set<string>) => {
  let key =
    name.replaceAll(/[^A-Za-z0-9_.-]+/gu, "_").replaceAll(/^_+|_+$/gu, "") ||
    place;
  key = key.slice(0, 64);
  if (taken.has(key)) {
    key = `${place}_${key}`.slice(0, 64);
  }
  let unique = key;
  for (let n = 2; taken.has(unique); n += 1) {
    unique = `${key.slice(0, 60)}_${n}`;
  }
  taken.add(unique);
  return unique;
};

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

const describe = (op: Json, method: string, path: string) => {
  const summary = typeof op.summary === "string" ? op.summary.trim() : "";
  const details =
    typeof op.description === "string" ? op.description.trim() : "";
  // A description that starts with its summary is told once.
  const text = clip(
    details.startsWith(summary)
      ? details
      : [summary, details].filter(Boolean).join("\n\n"),
    DESCRIPTION_MAX
  );
  const deprecated = op.deprecated === true ? "Deprecated. " : "";
  return `${deprecated}${text}${text ? "\n\n" : ""}${method.toUpperCase()} ${path}`;
};

interface Body {
  type: "json" | "form";
  required: boolean;
  schema: unknown;
}

/** An operation this app cannot call: left out, the admin is told why. */
interface Skip {
  skip: ApiSpecWarningCode;
}

/** The body, in the media type this app sends first: JSON, else a form. A file the model cannot send. */
const bodyOf = (ctx: Context, op: Json): Body | Skip | null => {
  const body =
    op.requestBody === undefined ? null : follow(ctx, op.requestBody);
  if (!body || !isObject(body.content)) {
    return null;
  }
  const types = Object.keys(body.content);
  const json = types.find((t) =>
    /^application\/(?:[\w.+-]+\+)?json\b/iu.test(t)
  );
  const form = types.find((t) =>
    /^application\/x-www-form-urlencoded\b/iu.test(t)
  );
  const chosen = json ?? form;
  const required = body.required === true;
  if (!chosen) {
    // A file or multipart: a model cannot send one; without it the operation may still work.
    return types.length > 0 && required ? { skip: "skipped_body" } : null;
  }
  const media = body.content[chosen];
  return {
    required,
    schema: isObject(media) ? (media.schema ?? {}) : {},
    type: chosen === json ? "json" : "form",
  };
};

/** Headers the request sets itself; a description's parameter of that name is not asked for. */
const OWN_HEADERS = new Set([
  "accept",
  "authorization",
  "connection",
  "content-length",
  "content-type",
  "cookie",
  "host",
  "transfer-encoding",
]);

interface SecurityParam {
  in: string;
  name: string;
}

const STYLES = new Set([
  "form",
  "spaceDelimited",
  "pipeDelimited",
  "deepObject",
]);

interface OperationInput {
  method: ApiMethod;
  path: string;
  op: Json;
  shared: unknown[];
  names: Set<string>;
  security: SecurityParam[];
}

/** The operation's parameters by place and name: its own replace the path's of the same name and place. */
const parametersOf = (ctx: Context, input: OperationInput) => {
  const byPlace = new Map<string, Json>();
  const own = Array.isArray(input.op.parameters) ? input.op.parameters : [];
  for (const raw of [...input.shared, ...own]) {
    const param = follow(ctx, raw);
    if (
      param &&
      typeof param.name === "string" &&
      typeof param.in === "string"
    ) {
      byPlace.set(`${param.in}:${param.name}`, param);
    }
  }
  return [...byPlace.values()];
};

/** What the model never fills: the key (the app sets it), a header the request sets itself, what is not asked. */
const isLeftOut = (
  input: OperationInput,
  name: string,
  place: string
): boolean => {
  const header = place === "header";
  const isKey = input.security.some(
    (s) =>
      s.in === place &&
      (header ? s.name.toLowerCase() === name.toLowerCase() : s.name === name)
  );
  return (
    isKey ||
    (header && OWN_HEADERS.has(name.toLowerCase())) ||
    (place !== "path" && place !== "query" && !header) ||
    (place === "path" && !input.path.includes(`{${name}}`))
  );
};

/** A parameter's schema, with its description when the schema has none. */
const paramSchema = (state: Inline, param: Json) => {
  const content = isObject(param.content)
    ? Object.values(param.content)[0]
    : undefined;
  const raw =
    param.schema ?? (isObject(content) ? content.schema : undefined) ?? {};
  const schema = inlineSchema(state, raw, [], 0);
  return isObject(schema) &&
    typeof param.description === "string" &&
    !schema.description
    ? { ...schema, description: clip(param.description.trim(), 500) }
    : schema;
};

interface Input {
  params: ApiParam[];
  properties: Json;
  required: string[];
  keys: Set<string>;
}

/** The model's input for the parameters; a cookie it would need leaves the operation out. */
const paramsInput = (state: Inline, input: OperationInput): Input | Skip => {
  const out: Input = {
    keys: new Set(["body"]),
    params: [],
    properties: {},
    required: [],
  };
  for (const param of parametersOf(state.ctx, input)) {
    const name = param.name as string;
    const place = param.in as string;
    if (place === "cookie" && param.required === true) {
      return { skip: "skipped_cookie" };
    }
    if (isLeftOut(input, name, place)) {
      continue;
    }
    const key = keyFor(name, place, out.keys);
    out.properties[key] = paramSchema(state, param);
    const needed = place === "path" || param.required === true;
    if (needed) {
      out.required.push(key);
    }
    out.params.push({
      in: place as ApiParam["in"],
      key,
      name,
      required: needed,
      ...(typeof param.style === "string" && STYLES.has(param.style)
        ? { style: param.style as ApiParam["style"] }
        : {}),
      ...(typeof param.explode === "boolean" ? { explode: param.explode } : {}),
    });
  }
  // A variable of the path the description forgot to list is still needed.
  for (const match of input.path.matchAll(/\{(?<name>[^}]+)\}/gu)) {
    const name = match.groups?.name;
    if (name && !out.params.some((p) => p.in === "path" && p.name === name)) {
      const key = keyFor(name, "path", out.keys);
      out.properties[key] = { type: "string" };
      out.required.push(key);
      out.params.push({ in: "path", key, name, required: true });
    }
  }
  return out;
};

/** Only reads: GET, HEAD, OPTIONS — unless the description says otherwise with `x-metobe-read-only`. */
const readOnlyOf = (op: Json, method: ApiMethod) => {
  const marked = op["x-metobe-read-only"];
  return typeof marked === "boolean"
    ? marked
    : method === "get" || method === "head" || method === "options";
};

const compileOperation = (
  ctx: Context,
  input: OperationInput
): ApiOperation | Skip => {
  const { method, op, path } = input;
  const where = `${method.toUpperCase()} ${path}`;
  const state: Inline = { budget: SCHEMA_NODES_MAX, ctx, trimmed: false };
  const fields = paramsInput(state, input);
  if ("skip" in fields) {
    return fields;
  }
  const body = bodyOf(ctx, op);
  if (body && "skip" in body) {
    return body;
  }
  const { params, properties, required } = fields;
  if (body) {
    properties.body = inlineSchema(state, body.schema, [], 0);
    if (body.required) {
      required.push("body");
    }
  }
  if (state.trimmed) {
    warn(ctx, "trimmed_schema", where);
  }
  const readOnly = readOnlyOf(op, method);
  const summary = typeof op.summary === "string" ? op.summary.trim() : "";
  return {
    ...(body ? { body: { required: body.required, type: body.type } } : {}),
    description: describe(op, method, path),
    destructive: method === "delete" && !readOnly,
    inputSchema: {
      additionalProperties: false,
      properties,
      ...(required.length > 0 ? { required } : {}),
      type: "object",
    },
    method,
    name: nameFor(op, method, path, input.names),
    params,
    path,
    readOnly,
    ...(summary ? { title: clip(summary, TITLE_MAX) } : {}),
  };
};

/** The security requirements in force: the description's own, else the first operation's that has some. */
const requirementNames = (doc: Json): string[] | null => {
  const first = (list: unknown) =>
    Array.isArray(list)
      ? list.find((r) => isObject(r) && Object.keys(r).length > 0)
      : undefined;
  const global = first(doc.security);
  if (isObject(global)) {
    return Object.keys(global);
  }
  if (Array.isArray(doc.security)) {
    // `security: []` or `[{}]` — the API says it needs no key.
    return [];
  }
  for (const item of Object.values(isObject(doc.paths) ? doc.paths : {})) {
    for (const op of Object.values(isObject(item) ? item : {})) {
      const found = isObject(op) ? first(op.security) : undefined;
      if (isObject(found)) {
        return Object.keys(found);
      }
    }
  }
  return null;
};

/** A security scheme as a way this app knows to sign in; null for one it cannot use (a cookie). */
const hintOf = (ctx: Context, scheme: Json): ApiAuthHint | null => {
  const kind =
    typeof scheme.scheme === "string" ? scheme.scheme.toLowerCase() : "";
  const name = typeof scheme.name === "string" ? scheme.name : "";
  if (scheme.type === "http" && (kind === "bearer" || kind === "basic")) {
    return { auth: kind };
  }
  if (
    scheme.type === "apiKey" &&
    scheme.in === "header" &&
    /^[A-Za-z0-9-]{1,64}$/u.test(name)
  ) {
    return { auth: "header", headerName: name };
  }
  if (
    scheme.type === "apiKey" &&
    scheme.in === "query" &&
    /^[A-Za-z0-9_.\-[\]]{1,64}$/u.test(name)
  ) {
    return { auth: "query", queryName: name };
  }
  if (scheme.type === "oauth2" || scheme.type === "openIdConnect") {
    // No sign-in through the provider for an API yet: a token from it goes as a Bearer one.
    warn(ctx, "oauth");
    return { auth: "bearer" };
  }
  return null;
};

/** How the description says to sign in, as a way this app knows; null when it names one this app cannot use. */
const authOf = (ctx: Context, schemes: Json): ApiAuthHint | null => {
  const names = requirementNames(ctx.doc) ?? Object.keys(schemes);
  if (names.length === 0) {
    return { auth: "none" };
  }
  for (const name of names) {
    const scheme = follow(ctx, schemes[name]);
    const hint = scheme ? hintOf(ctx, scheme) : null;
    if (hint) {
      return hint;
    }
  }
  return null;
};

/**
 * `info.x-metobe-auth` — what the description's author says about signing in, beyond what OpenAPI can: the way
 * itself (a webhook's key sits in the address, which OpenAPI has no scheme for), and how to get the key.
 */
const authNoteOf = (
  info: Json
): Partial<ApiAuthHint> & { auth?: ApiAuthHint["auth"] } => {
  const note = info["x-metobe-auth"];
  if (!isObject(note)) {
    return {};
  }
  const kind = apiAuthKinds.find((x) => x === note.auth);
  const help =
    typeof note.help === "string" && note.help.trim()
      ? clip(note.help.trim(), 1000)
      : undefined;
  const link = typeof note.helpUrl === "string" ? note.helpUrl.trim() : "";
  const helpUrl = /^https?:\/\/\S+$/u.test(link) ? link : undefined;
  return { auth: kind, help, helpUrl };
};

/**
 * Services whose sign-in the description cannot say (OpenAPI has no scheme for a key in the address) and whose
 * how-to the admin would otherwise look for: told by the API's address or title, unless the description has its own note.
 */
const knownNotes: {
  match: (servers: string[], title: string) => boolean;
  note: Pick<ApiAuthHint, "auth" | "help" | "helpUrl">;
}[] = [
  {
    match: (servers, title) =>
      /битрикс\s?24|bitrix\s?24/iu.test(title) ||
      servers.some((url) => /(?:^|[./])bitrix24\.[a-z]+(?:\/|$|:)/iu.test(url)),
    note: {
      auth: "path",
      help: "Нужен входящий вебхук Битрикс24. Откройте в Битрикс24 раздел «Разработчикам» → «Готовые сценарии» → «Другое» → «Входящий вебхук». В блоке «Настройка прав» отметьте нужные области (im, log, calendar, task, crm, disk, user, department) и нажмите «Создать». Скопируйте адрес из поля «Вебхук для вызова rest api» и уберите в конце имя метода: нужно всё до /rest/<ID>/<код>/ включительно. Вебхук работает с правами того, кто его создал. Если пункта «Входящий вебхук» нет, попросите администратора разрешить вам создавать вебхуки.",
      helpUrl:
        "https://apidocs.bitrix24.ru/local-integrations/local-webhooks.html",
    },
  },
];

/** The way to sign in: the description's own note wins over a known service's, and that over what its security schemes say. */
const withAuthNote = (
  hint: ApiAuthHint | null,
  info: Json,
  known: { servers: string[]; title: string }
): ApiAuthHint | null => {
  const own = authNoteOf(info);
  const service = knownNotes.find((x) => x.match(known.servers, known.title));
  const { auth, help, helpUrl } =
    own.auth || own.help ? own : { ...service?.note };
  if (!(auth || help || helpUrl)) {
    return hint;
  }
  const base: ApiAuthHint = auth ? { auth } : (hint ?? { auth: "none" });
  return {
    ...base,
    ...(help ? { help } : {}),
    ...(helpUrl ? { helpUrl } : {}),
  };
};

/** The parameters every key scheme takes its key in: the app sets them, the model never does. */
const securityParams = (schemes: Json, ctx: Context): SecurityParam[] =>
  Object.values(schemes).flatMap((raw) => {
    const scheme = follow(ctx, raw);
    return scheme?.type === "apiKey" &&
      typeof scheme.name === "string" &&
      typeof scheme.in === "string"
      ? [{ in: scheme.in, name: scheme.name }]
      : [];
  });

/** The API's addresses, with their variables at the defaults; relative ones stay relative. */
const serversOf = (doc: Json): string[] => {
  const list = Array.isArray(doc.servers) ? doc.servers : [];
  const urls = list.flatMap((server) => {
    if (!isObject(server) || typeof server.url !== "string") {
      return [];
    }
    const variables = isObject(server.variables) ? server.variables : {};
    const url = server.url.replaceAll(
      /\{(?<name>[^}]+)\}/gu,
      (whole, name: string) => {
        const variable = variables[name];
        return isObject(variable) && typeof variable.default === "string"
          ? variable.default
          : whole;
      }
    );
    return url.includes("{") ? [] : [url];
  });
  return [...new Set(urls)];
};

/** The servers as absolute addresses: a relative one against the description's link; http(s) only. */
export const absoluteServers = (servers: string[], specUrl?: string) =>
  servers.flatMap((server) => {
    try {
      const url = new URL(server, specUrl);
      return url.protocol === "http:" || url.protocol === "https:"
        ? [url.toString().replace(/\/+$/u, "")]
        : [];
    } catch {
      return [];
    }
  });

export interface CompiledSpec {
  title: string;
  version: string | null;
  operations: ApiOperation[];
  servers: string[];
  auth: ApiAuthHint | null;
  warnings: ApiSpecWarning[];
}

/** A description as OpenAPI 3.1, the version this compiler reads; Swagger 2.0 and 3.0 are brought up to it. */
const asOpenApi31 = (parsed: unknown): Json => {
  const openapi = openapiVersionOf(parsed);
  if (!openapi || !isObject(parsed)) {
    throw new SpecError("not_openapi");
  }
  // The upgrader changes what it is given.
  return (openapi.startsWith("3.1") || openapi.startsWith("3.2")
    ? parsed
    : upgrade(structuredClone(parsed), "3.1")) as unknown as Json;
};

/** Every operation of every path, compiled; past the cap and what cannot be called — left out, with a warning. */
const operationsOf = (ctx: Context, security: SecurityParam[]) => {
  const names = new Set<string>();
  const operations: ApiOperation[] = [];
  const paths = isObject(ctx.doc.paths) ? ctx.doc.paths : {};
  for (const [path, raw] of Object.entries(paths)) {
    const item = follow(ctx, raw);
    const shared = Array.isArray(item?.parameters) ? item.parameters : [];
    for (const method of apiMethods) {
      const op = item?.[method];
      if (isObject(op) && operations.length >= MAX_OPERATIONS) {
        warn(ctx, "too_many");
      } else if (isObject(op)) {
        const compiled = compileOperation(ctx, {
          method,
          names,
          op,
          path,
          security,
          shared,
        });
        if ("skip" in compiled) {
          warn(ctx, compiled.skip, `${method.toUpperCase()} ${path}`);
        } else {
          operations.push(compiled);
        }
      }
    }
  }
  return operations;
};

/** A parsed description, compiled. Throws `SpecError` for what is not OpenAPI or has no operation to call. */
export const compileSpec = (parsed: unknown): CompiledSpec => {
  const doc = asOpenApi31(parsed);
  const ctx: Context = { doc, warned: new Set(), warnings: [] };
  const components = isObject(doc.components) ? doc.components : {};
  const schemes = isObject(components.securitySchemes)
    ? components.securitySchemes
    : {};
  const operations = operationsOf(ctx, securityParams(schemes, ctx));
  if (operations.length === 0) {
    throw new SpecError("no_operations");
  }
  const info = isObject(doc.info) ? doc.info : {};
  const servers = serversOf(doc);
  const title =
    typeof info.title === "string" && info.title.trim()
      ? clip(info.title.trim(), 100)
      : "API";
  return {
    auth: withAuthNote(authOf(ctx, schemes), info, { servers, title }),
    operations,
    servers,
    title,
    version:
      typeof info.version === "string" && info.version.trim()
        ? clip(info.version.trim(), 50)
        : null,
    warnings: ctx.warnings,
  };
};
