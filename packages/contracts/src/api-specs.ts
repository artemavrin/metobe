import type { ApiAuthKind } from "./catalog";

// An API's OpenAPI description, compiled into operations (ARCH §17.8): each operation is a tool of the chat, called
// by our own code — the model never sees an address or a key. One record per content, shared by every catalog item
// that uses it.

export const apiMethods = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
] as const;
export type ApiMethod = (typeof apiMethods)[number];

/** A parameter the model fills: in the address, the query or a header. Cookies are not sent. */
export interface ApiParam {
  /** Its property in the tool's input: the name, made safe for a tool schema. */
  key: string;
  /** Its name in the request. */
  name: string;
  in: "path" | "query" | "header";
  required: boolean;
  /** How an array or an object goes into the query (OpenAPI `style`/`explode`); none — `form`, exploded. */
  style?: "form" | "spaceDelimited" | "pipeDelimited" | "deepObject";
  explode?: boolean;
}

/** An operation of the API as a tool: `<key>_<name>` in a chat. */
export interface ApiOperation {
  name: string;
  method: ApiMethod;
  /** As in the description, with `{param}` in it: `/users/{id}`. */
  path: string;
  /** Its summary, for the admin's list. */
  title?: string;
  /** For the model: the summary and description, with the method and path. */
  description: string;
  /** Only reads: GET, HEAD, OPTIONS, or what the description marks with `x-metobe-read-only`. */
  readOnly: boolean;
  /** DELETE. */
  destructive: boolean;
  params: ApiParam[];
  /** The request's body, under `body` in the input: JSON or a form. */
  body?: { type: "json" | "form"; required: boolean };
  /** The tool's input as JSON Schema: the parameters by their keys, and `body`. */
  inputSchema: Record<string, unknown>;
}

/** What the description says about signing in, as a way this API item knows. */
export interface ApiAuthHint {
  auth: ApiAuthKind;
  headerName?: string;
  queryName?: string;
  /** How to get the key, in the description's own words (`info.x-metobe-auth`): shown where the key is asked for. */
  help?: string;
  /** Where to read more about getting the key. */
  helpUrl?: string;
}

/** What was left out or changed while compiling, for the admin. `where` — the operation or the reference. */
export const apiSpecWarningCodes = [
  "external_ref",
  "broken_ref",
  "skipped_body",
  "skipped_cookie",
  "oauth",
  "too_many",
  "trimmed_schema",
] as const;
export type ApiSpecWarningCode = (typeof apiSpecWarningCodes)[number];
export interface ApiSpecWarning {
  code: ApiSpecWarningCode;
  where?: string;
}

/** A description as the settings show it. */
export interface ApiSpecSummary {
  id: string;
  title: string;
  version: string | null;
  operations: number;
  /** The API's addresses from the description, absolute. */
  servers: string[];
  auth: ApiAuthHint | null;
  warnings: ApiSpecWarning[];
  createdAt: string;
}

/** Why a description could not be taken. */
export const apiSpecErrors = [
  "fetch",
  "too_big",
  "parse",
  "not_openapi",
  "no_operations",
] as const;
export type ApiSpecError = (typeof apiSpecErrors)[number];

/** The biggest description taken, by link or as a file. */
export const API_SPEC_MAX_BYTES = 10 * 1024 * 1024;
