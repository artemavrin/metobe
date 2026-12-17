import { once } from "node:events";
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import type { ApiOperation } from "@metobe/contracts/api-specs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  callOperation,
  maskSecrets,
  pathSecretOf,
  requestFor,
} from "./api-call";
import type { ApiAuth, CallTarget } from "./api-call";

const op = (patch: Partial<ApiOperation>): ApiOperation => ({
  description: "",
  destructive: false,
  inputSchema: { type: "object" },
  method: "get",
  name: "op",
  params: [],
  path: "/x",
  readOnly: true,
  ...patch,
});

interface Seen {
  method: string;
  url: string;
  headers: IncomingMessage["headers"];
  body: string;
}

let server: Server;
let origin = "";
const seen: Seen[] = [];
let handler: (req: IncomingMessage, res: ServerResponse, n: number) => void = (
  _req,
  res
) => res.end("{}");

beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      seen.push({
        body: Buffer.concat(chunks).toString(),
        headers: req.headers,
        method: req.method ?? "",
        url: req.url ?? "",
      });
      handler(req, res, seen.length);
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.close();
  await once(server, "close");
});

beforeEach(() => {
  seen.length = 0;
  handler = (_req, res) => {
    res.setHeader("content-type", "application/json");
    res.end('{"ok":true}');
  };
});

const target = (auth?: ApiAuth, base = `${origin}/api/`): CallTarget => ({
  auth: auth ?? { kind: "none" },
  base,
  fetch,
});

const textOf = (result: { content: { text: string }[] }) =>
  result.content[0]?.text;

describe("requestFor", () => {
  it("puts parameters into the path, the query and headers under the base", () => {
    const request = requestFor(
      op({
        params: [
          { in: "path", key: "id", name: "id", required: true },
          { in: "query", key: "tags", name: "tags", required: false },
          {
            explode: false,
            in: "query",
            key: "ids",
            name: "ids",
            required: false,
          },
          {
            in: "query",
            key: "filter",
            name: "filter",
            required: false,
            style: "deepObject",
          },
          { in: "header", key: "X_Trace", name: "X-Trace", required: false },
          {
            in: "header",
            key: "Authorization",
            name: "Authorization",
            required: false,
          },
        ],
        path: "/users/{id}",
      }),
      {
        Authorization: "Bearer stolen",
        X_Trace: "t1",
        filter: { ">DATE": "2026-01-01", ID: [1, 2] },
        id: "a b/c",
        ids: [1, 2],
        tags: ["x", "y"],
      },
      { auth: { kind: "none" }, base: "https://api.example.com/v1/?lang=ru" }
    );
    expect(request.url.pathname).toBe("/v1/users/a%20b%2Fc");
    expect([...request.url.searchParams]).toEqual([
      ["lang", "ru"],
      ["tags", "x"],
      ["tags", "y"],
      ["ids", "1,2"],
      ["filter[>DATE]", "2026-01-01"],
      ["filter[ID][0]", "1"],
      ["filter[ID][1]", "2"],
    ]);
    expect(request.headers.get("x-trace")).toBe("t1");
    expect(request.headers.get("authorization")).toBeNull();
  });

  it("refuses a path parameter that leads out of the base", () => {
    expect(() =>
      requestFor(
        op({
          params: [{ in: "path", key: "id", name: "id", required: true }],
          path: "/{id}",
        }),
        { id: ".." },
        { auth: { kind: "none" }, base: "https://api.example.com/v1" }
      )
    ).toThrow("outside the API");
  });

  it("asks for what is required", () => {
    expect(() =>
      requestFor(
        op({
          body: { required: true, type: "json" },
          params: [{ in: "query", key: "q", name: "q", required: true }],
        }),
        {},
        { auth: { kind: "none" }, base: "https://api.example.com" }
      )
    ).toThrow("Missing required input: q, body.");
  });

  it("puts the key where the item says", () => {
    const base = "https://api.example.com/rest/";
    const get = (auth: ApiAuth) =>
      requestFor(op({ path: "/user.current" }), {}, { auth, base });
    expect(
      get({ kind: "bearer", token: "t0ken" }).headers.get("authorization")
    ).toBe("Bearer t0ken");
    expect(
      get({ kind: "header", name: "X-Key", value: "k3y" }).headers.get("x-key")
    ).toBe("k3y");
    expect(
      get({ kind: "query", name: "auth", value: "k3y" }).url.toString()
    ).toBe("https://api.example.com/rest/user.current?auth=k3y");
    expect(
      get({ kind: "basic", pair: "ann:pw" }).headers.get("authorization")
    ).toBe(`Basic ${Buffer.from("ann:pw").toString("base64")}`);
    expect(get({ kind: "path", segment: "1/abc123" }).url.toString()).toBe(
      "https://api.example.com/rest/1/abc123/user.current"
    );
  });

  it("sends a form body the way PHP reads it", () => {
    const request = requestFor(
      op({ body: { required: true, type: "form" }, method: "post" }),
      { body: { fields: { TAGS: ["a"], TEXT: "Note" }, id: 5 } },
      { auth: { kind: "none" }, base: "https://api.example.com" }
    );
    expect(request.headers.get("content-type")).toBe(
      "application/x-www-form-urlencoded"
    );
    expect(decodeURIComponent(request.body ?? "")).toBe(
      "fields[TAGS][0]=a&fields[TEXT]=Note&id=5"
    );
  });
});

describe("callOperation", () => {
  it("returns the answer as compact JSON text, MCP-shaped", async () => {
    handler = (_req, res) => {
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end('{ "result": [ { "id": 1 } ] }');
    };
    const result = await callOperation(
      op({ body: { required: false, type: "json" }, method: "post" }),
      { body: { a: 1 } },
      target({ kind: "bearer", token: "secret-token" })
    );
    expect(result).toEqual({
      content: [{ text: '{"result":[{"id":1}]}', type: "text" }],
      status: 200,
    });
    expect(seen[0]?.url).toBe("/api/x");
    expect(seen[0]?.body).toBe('{"a":1}');
    expect(seen[0]?.headers.authorization).toBe("Bearer secret-token");
  });

  it("tells an error with its status and never the key", async () => {
    handler = (req, res) => {
      res.statusCode = 401;
      res.end(`bad key ${req.url ?? ""}`);
    };
    const result = await callOperation(
      op({}),
      {},
      target({ kind: "query", name: "key", value: "s3cr3t-value" })
    );
    expect(result.isError).toBe(true);
    expect(result.status).toBe(401);
    expect(textOf(result)).toBe(
      "HTTP 401 Unauthorized\nbad key /api/x?key=•••"
    );
  });

  it("follows a redirect of a read on the same host only", async () => {
    handler = (req, res, n) => {
      if (n === 1) {
        res.statusCode = 302;
        res.setHeader("location", "/api/y");
        res.end();
      } else if (n === 2) {
        res.statusCode = 302;
        res.setHeader("location", "https://elsewhere.example.com/");
        res.end();
      } else {
        res.end("never");
      }
    };
    const result = await callOperation(op({}), {}, target());
    expect(seen.map((s) => s.url)).toEqual(["/api/x", "/api/y"]);
    expect(textOf(result)).toBe(
      "HTTP 302 Found → https://elsewhere.example.com/"
    );
  });

  it("tries once more after «too many requests»", async () => {
    handler = (_req, res, n) => {
      if (n === 1) {
        res.statusCode = 429;
        res.setHeader("retry-after", "0");
        res.end();
      } else {
        res.end("done");
      }
    };
    const result = await callOperation(op({}), {}, target());
    expect(seen).toHaveLength(2);
    expect(textOf(result)).toBe("done");
  });

  it("does not wait long for a busy API", async () => {
    handler = (_req, res) => {
      res.statusCode = 503;
      res.setHeader("retry-after", "120");
      res.end("busy");
    };
    const result = await callOperation(op({}), {}, target());
    expect(seen).toHaveLength(1);
    expect(textOf(result)).toBe("HTTP 503 Service Unavailable\nbusy");
  });

  it("does not read an answer past its cap", async () => {
    handler = (_req, res) => {
      res.setHeader("content-type", "text/plain");
      res.end("x".repeat(6 * 1024 * 1024));
    };
    const result = await callOperation(op({}), {}, target());
    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/bigger than 5 MB/u);
  });

  it("names a file instead of passing it on", async () => {
    handler = (_req, res) => {
      res.setHeader("content-type", "application/pdf");
      res.end(Buffer.from([1, 2, 3]));
    };
    const result = await callOperation(op({}), {}, target());
    expect(textOf(result)).toBe(
      "(The answer is a file: application/pdf, 3 bytes. Files are not passed on.)"
    );
  });

  it("tells the model what its input lacks instead of calling", async () => {
    const result = await callOperation(
      op({ params: [{ in: "query", key: "q", name: "q", required: true }] }),
      {},
      target()
    );
    expect(seen).toHaveLength(0);
    expect(result).toEqual({
      content: [{ text: "Missing required input: q.", type: "text" }],
      isError: true,
    });
  });

  it("masks a webhook's secret path in a failure", async () => {
    const result = await callOperation(
      op({}),
      {},
      target(
        { kind: "path", segment: "7/abcdef123" },
        "http://127.0.0.1:1/rest/"
      )
    );
    expect(result.isError).toBe(true);
    expect(textOf(result)).not.toContain("abcdef123");
  });
});

describe("maskSecrets", () => {
  it("hides a basic password, alone and inside the header", () => {
    const auth: ApiAuth = { kind: "basic", pair: "ann:pa55word" };
    const base64 = Buffer.from("ann:pa55word").toString("base64");
    expect(maskSecrets(`pa55word / ${base64}`, auth)).toBe("••• / •••");
  });
});

describe("pathSecretOf", () => {
  const base = "https://api.example.com/rest/";
  it("keeps the part after the base of a pasted address", () => {
    expect(pathSecretOf(base, "https://api.example.com/rest/1/abc123/")).toBe(
      "1/abc123"
    );
    expect(pathSecretOf(base, " /1/abc123/ ")).toBe("1/abc123");
  });
  it("refuses another host, another base and dot segments", () => {
    expect(
      pathSecretOf(base, "https://evil.example.com/rest/1/abc/")
    ).toBeNull();
    expect(pathSecretOf(base, "https://api.example.com/api/1/abc/")).toBeNull();
    expect(pathSecretOf(base, "1/../abc")).toBeNull();
    expect(pathSecretOf(base, "")).toBeNull();
  });
});
