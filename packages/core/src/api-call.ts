import { setTimeout as sleep } from "node:timers/promises";

import type { ApiOperation, ApiParam } from "@metobe/contracts/api-specs";

// An API operation called for the model (ARCH §17.8): the request is built from the operation and the model's input,
// the key goes where the item says — a header, the query, the address — and never back: the answer and any error
// reach the model with every secret masked. The answer is MCP-shaped (`content`, `isError`), so the widgets and the
// rest of the chat read it as any server's.

/** How the key reaches the API, with the secret itself. */
export type ApiAuth =
  | { kind: "none" }
  | { kind: "bearer"; token: string }
  | { kind: "header"; name: string; value: string }
  | { kind: "query"; name: string; value: string }
  | { kind: "basic"; pair: string }
  | { kind: "path"; segment: string };

export interface CallTarget {
  /** The API's base address; every request stays under it. */
  base: string;
  auth: ApiAuth;
  fetch: typeof fetch;
}

export interface ApiResult {
  content: { type: "text"; text: string }[];
  isError?: true;
  /** The HTTP status, for the caller (a refused key); not shown to the model. */
  status?: number;
}

const TIMEOUT_MS = 30_000;
/** An answer past this is not read: a model cannot use it, and it would fill the memory. */
const ANSWER_MAX_BYTES = 5 * 1024 * 1024;
/** Of an error's body, this much is told. */
const ERROR_BODY_MAX = 4000;
/** Redirects followed for a read on the same host. */
const REDIRECTS_MAX = 3;
/** One more try after a «too many requests» or «busy», waiting what the API asks for, up to this. */
const RETRY_WAIT_MAX_MS = 10_000;
const RETRY_WAIT_MS = 1000;

/** The model's input does not fit the operation: told to the model as is, it asks again. */
export class InputError extends Error {
  override readonly name = "InputError";
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const scalar = (value: unknown) => {
  if (typeof value === "string") {
    return value;
  }
  return typeof value === "object" && value !== null
    ? JSON.stringify(value)
    : String(value);
};

/** Nested values as `name[key][0]=…`, the way PHP and Rails read a query or a form. */
const flatten = (value: unknown, prefix: string): [string, string][] => {
  if (Array.isArray(value)) {
    return value.flatMap((v, i) => flatten(v, `${prefix}[${i}]`));
  }
  if (isObject(value)) {
    return Object.entries(value).flatMap(([k, v]) =>
      flatten(v, `${prefix}[${k}]`)
    );
  }
  return value === undefined || value === null ? [] : [[prefix, scalar(value)]];
};

const DELIMITERS: Record<string, string> = {
  pipeDelimited: "|",
  spaceDelimited: " ",
};

/** A query parameter's pairs as OpenAPI says: `form` exploded by default, arrays and objects by their style. */
const queryPairs = (param: ApiParam, value: unknown): [string, string][] => {
  const style = param.style ?? "form";
  const explode = param.explode ?? style === "form";
  if (Array.isArray(value)) {
    return style === "form" && explode
      ? value.map((v) => [param.name, scalar(v)])
      : [[param.name, value.map(scalar).join(DELIMITERS[style] ?? ",")]];
  }
  if (!isObject(value)) {
    return [[param.name, scalar(value)]];
  }
  if (style === "deepObject") {
    return flatten(value, param.name);
  }
  return explode
    ? Object.entries(value).map(([k, v]) => [k, scalar(v)])
    : [
        [
          param.name,
          Object.entries(value)
            .flatMap(([k, v]) => [k, scalar(v)])
            .join(","),
        ],
      ];
};

/** Headers the request sets itself: a parameter never replaces them. */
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

export interface ApiRequest {
  body: string | undefined;
  headers: Headers;
  method: string;
  url: URL;
}

/** The path of the base, with a key in the address after it: every request stays under it. */
const prefixOf = (base: URL, auth: ApiAuth) => {
  const root = base.pathname.replace(/\/+$/u, "");
  if (auth.kind !== "path") {
    return root;
  }
  const segment = auth.segment
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
  return `${root}/${segment}`;
};

const isMissing = (value: unknown) => value === undefined || value === null;

/** What the model left out of what the operation requires: told back, it asks again. */
const checkRequired = (op: ApiOperation, values: Json) => {
  const missing = op.params
    .filter((p) => p.required && isMissing(values[p.key]))
    .map((p) => p.key);
  if (op.body?.required && values.body === undefined) {
    missing.push("body");
  }
  if (missing.length > 0) {
    throw new InputError(`Missing required input: ${missing.join(", ")}.`);
  }
};

/** The address: the path's parameters encoded, under the base; `..` in a value that leaves it is refused. */
const urlFor = (op: ApiOperation, values: Json, base: URL, prefix: string) => {
  const path = op.path.replaceAll(
    /\{(?<name>[^}]+)\}/gu,
    (_whole, name: string) => {
      const param = op.params.find((p) => p.in === "path" && p.name === name);
      return encodeURIComponent(scalar(param ? values[param.key] : ""));
    }
  );
  const url = new URL(
    `${base.origin}${prefix}${path.startsWith("/") ? path : `/${path}`}`
  );
  if (url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) {
    throw new InputError("A path parameter leads outside the API.");
  }
  url.search = base.search;
  return url;
};

/** The key where the item says: a header, or the query. */
const putKey = (auth: ApiAuth, headers: Headers, url: URL) => {
  switch (auth.kind) {
    case "bearer": {
      headers.set("authorization", `Bearer ${auth.token}`);
      break;
    }
    case "basic": {
      headers.set(
        "authorization",
        `Basic ${Buffer.from(auth.pair).toString("base64")}`
      );
      break;
    }
    case "header": {
      headers.set(auth.name, auth.value);
      break;
    }
    case "query": {
      url.searchParams.set(auth.name, auth.value);
      break;
    }
    default: {
      break;
    }
  }
};

/** The body: JSON as it is, a form's fields as `name[key]=…`. */
const bodyFor = (op: ApiOperation, values: Json, headers: Headers) => {
  if (!op.body || values.body === undefined) {
    return;
  }
  if (op.body.type === "json") {
    headers.set("content-type", "application/json");
    return JSON.stringify(values.body);
  }
  if (!isObject(values.body)) {
    throw new InputError("The body must be an object of form fields.");
  }
  headers.set("content-type", "application/x-www-form-urlencoded");
  return new URLSearchParams(
    Object.entries(values.body).flatMap(([k, v]): [string, string][] => {
      if (isObject(v) || Array.isArray(v)) {
        return flatten(v, k);
      }
      return isMissing(v) ? [] : [[k, scalar(v)]];
    })
  ).toString();
};

/**
 * The request for an operation: the address under the base (a parameter cannot lead out of it), the query, the
 * headers and the body. Throws `InputError` for what the model got wrong.
 */
export const requestFor = (
  op: ApiOperation,
  input: unknown,
  target: Pick<CallTarget, "auth" | "base">
): ApiRequest => {
  const values = isObject(input) ? input : {};
  checkRequired(op, values);
  const base = new URL(target.base);
  const url = urlFor(op, values, base, prefixOf(base, target.auth));
  const headers = new Headers({
    accept: "application/json, text/plain;q=0.9, */*;q=0.8",
  });
  for (const param of op.params) {
    const value = values[param.key];
    if (param.in === "query" && !isMissing(value)) {
      for (const [k, v] of queryPairs(param, value)) {
        url.searchParams.append(k, v);
      }
    } else if (
      param.in === "header" &&
      !isMissing(value) &&
      !OWN_HEADERS.has(param.name.toLowerCase())
    ) {
      headers.set(param.name, scalar(value));
    }
  }
  putKey(target.auth, headers, url);
  const body = bodyFor(op, values, headers);
  return { body, headers, method: op.method.toUpperCase(), url };
};

/**
 * A key in the address as kept: the part after the API's base. A whole address may be pasted (a webhook as the
 * service shows it); one of another host or outside the base is refused — null.
 */
export const pathSecretOf = (base: string, value: string): string | null => {
  let secret = value.trim();
  if (/^https?:\/\//iu.test(secret)) {
    let url: URL;
    try {
      url = new URL(secret);
    } catch {
      return null;
    }
    const root = new URL(base);
    const prefix = `${root.pathname.replace(/\/+$/u, "")}/`;
    if (url.origin !== root.origin || !url.pathname.startsWith(prefix)) {
      return null;
    }
    try {
      secret = decodeURIComponent(url.pathname.slice(prefix.length));
    } catch {
      return null;
    }
  }
  secret = secret.replaceAll(/^\/+|\/+$/gu, "");
  const parts = secret.split("/");
  return secret && !parts.some((p) => p === "" || p === "." || p === "..")
    ? secret
    : null;
};

/** The secrets of an auth as they are: a basic password alone too, a webhook's parts long enough to tell. */
const rawSecrets = (auth: ApiAuth): string[] => {
  switch (auth.kind) {
    case "bearer": {
      return [auth.token];
    }
    case "header":
    case "query": {
      return [auth.value];
    }
    case "basic": {
      return [
        auth.pair,
        Buffer.from(auth.pair).toString("base64"),
        auth.pair.slice(auth.pair.indexOf(":") + 1),
      ];
    }
    case "path": {
      return [
        auth.segment,
        ...auth.segment.split("/").filter((s) => s.length >= 6),
      ];
    }
    default: {
      return [];
    }
  }
};

/** A text with every secret of the auth replaced — raw or URL-encoded, the longest first. */
export const maskSecrets = (text: string, auth: ApiAuth) => {
  const secrets = [
    ...new Set(rawSecrets(auth).flatMap((s) => [s, encodeURIComponent(s)])),
  ].filter((s) => s.length >= 4);
  // oxlint-disable-next-line unicorn/no-array-sort -- a fresh array; toSorted is past the ES2022 target
  secrets.sort((a, b) => b.length - a.length);
  let masked = text;
  for (const secret of secrets) {
    masked = masked.replaceAll(secret, "•••");
  }
  return masked;
};

/** The body, up to the cap; past it the read stops and the answer is null. */
const readCapped = async (response: Response) => {
  const reader = response.body?.getReader();
  if (!reader) {
    return new Uint8Array();
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- a stream is read in order
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > ANSWER_MAX_BYTES) {
      // oxlint-disable-next-line no-await-in-loop -- the last step of the loop
      await reader.cancel().catch(() => null);
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
};

const TEXTUAL =
  /^(?:text\/|application\/(?:[\w.+-]+\+)?(?:json|xml)\b|application\/(?:javascript|x-www-form-urlencoded|yaml|x-yaml)\b)/iu;

/** The answer as text for the model: JSON compact, text as is, anything else only named. */
const textOf = (bytes: Uint8Array, type: string) => {
  if (bytes.byteLength === 0) {
    return "";
  }
  if (type && !TEXTUAL.test(type)) {
    return `(The answer is a file: ${type.split(";")[0]}, ${bytes.byteLength} bytes. Files are not passed on.)`;
  }
  const charset =
    /charset=(?<charset>[\w-]+)/iu.exec(type)?.groups?.charset ?? "utf-8";
  let text: string;
  try {
    text = new TextDecoder(charset).decode(bytes);
  } catch {
    text = new TextDecoder().decode(bytes);
  }
  try {
    return JSON.stringify(JSON.parse(text));
  } catch {
    return text;
  }
};

const waitFor = (response: Response) => {
  const header = response.headers.get("retry-after");
  if (!header) {
    return RETRY_WAIT_MS;
  }
  const seconds = Number(header);
  const ms = Number.isFinite(seconds)
    ? seconds * 1000
    : Date.parse(header) - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : RETRY_WAIT_MS;
};

/** Sends a request; a redirect is followed for a read on the same host, a «too many requests» is tried once more. */
const send = async (
  target: CallTarget,
  request: ApiRequest,
  signal: AbortSignal
) => {
  let { url } = request;
  let retried = false;
  for (let hops = 0; ;) {
    // oxlint-disable-next-line no-await-in-loop -- a redirect or a retry follows the answer before it
    const response = await target.fetch(url, {
      body: request.body,
      headers: request.headers,
      method: request.method,
      redirect: "manual",
      signal,
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      const next = location ? new URL(location, url) : null;
      const read = request.method === "GET" || request.method === "HEAD";
      if (next && read && next.origin === url.origin && hops < REDIRECTS_MAX) {
        // oxlint-disable-next-line no-await-in-loop -- the answer before is dropped first
        await response.body?.cancel().catch(() => null);
        url = next;
        hops += 1;
        continue;
      }
      return response;
    }
    if ((response.status === 429 || response.status === 503) && !retried) {
      const wait = waitFor(response);
      if (wait <= RETRY_WAIT_MAX_MS) {
        // oxlint-disable-next-line no-await-in-loop -- the answer before is dropped first
        await response.body?.cancel().catch(() => null);
        // oxlint-disable-next-line no-await-in-loop -- the wait the API asked for
        await sleep(wait, null, { signal });
        retried = true;
        continue;
      }
    }
    return response;
  }
};

/** Calls an operation with the model's input; never throws for what the API or the input did wrong. */
export const callOperation = async (
  op: ApiOperation,
  input: unknown,
  target: CallTarget,
  options: { abortSignal?: AbortSignal } = {}
): Promise<ApiResult> => {
  const mask = (text: string) => maskSecrets(text, target.auth);
  const fail = (text: string, status?: number): ApiResult => ({
    content: [{ text: mask(text), type: "text" }],
    isError: true,
    ...(status === undefined ? {} : { status }),
  });
  let request: ApiRequest;
  try {
    request = requestFor(op, input, target);
  } catch (error) {
    if (error instanceof InputError) {
      return fail(error.message);
    }
    throw error;
  }
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = options.abortSignal
    ? AbortSignal.any([options.abortSignal, timeout])
    : timeout;
  try {
    const response = await send(target, request, signal);
    const bytes = await readCapped(response);
    if (!bytes) {
      return fail(
        `The answer is bigger than ${ANSWER_MAX_BYTES / 1024 / 1024} MB and was not read. Ask for less: a filter, a page, fewer fields.`
      );
    }
    const text = textOf(bytes, response.headers.get("content-type") ?? "");
    if (response.status >= 300) {
      const location = response.headers.get("location");
      return fail(
        `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}${
          location && response.status < 400 ? ` → ${location}` : ""
        }${text ? `\n${text.slice(0, ERROR_BODY_MAX)}` : ""}`,
        response.status
      );
    }
    return {
      content: [
        {
          text: mask(text || `(HTTP ${response.status}: an empty answer.)`),
          type: "text",
        },
      ],
      status: response.status,
    };
  } catch (error) {
    if (options.abortSignal?.aborted) {
      throw error;
    }
    if (timeout.aborted) {
      return fail(`The API did not answer in ${TIMEOUT_MS / 1000} seconds.`);
    }
    const cause =
      error instanceof Error && error.cause instanceof Error
        ? `: ${error.cause.message}`
        : "";
    return fail(
      `The request failed: ${error instanceof Error ? error.message : String(error)}${cause}`
    );
  }
};
