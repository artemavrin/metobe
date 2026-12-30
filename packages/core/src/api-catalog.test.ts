import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import type { Db } from "@metobe/db/client";
import { runMigrations } from "@metobe/db/migrate";
import { user } from "@metobe/db/schema/auth";
import { apiSpecs } from "@metobe/db/schema/catalog";
import type { CatalogItem } from "@metobe/db/schema/catalog";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type * as ApiSpecsModule from "./api-specs";
import type * as CatalogModule from "./catalog";
import type * as McpModule from "./mcp";

vi.mock("server-only", () => ({}));

// Needs a database of its own: MEMORY_TEST_DATABASE_URL=postgres://… pnpm --filter @metobe/core test api-catalog
const DB_URL = process.env.MEMORY_TEST_DATABASE_URL;

const KEY = "notes-key-0123456789";
const run = randomBytes(4).toString("hex");
const options = { context: {}, messages: [], toolCallId: "call-1" };
const answered = { 200: { description: "OK" } };

/** A notes API: who the key belongs to, the notes to list and to add; with `next`, its next version. */
const notesSpec = (next = false) => ({
  components: {
    securitySchemes: { key: { in: "header", name: "X-Key", type: "apiKey" } },
  },
  // The run's own title: the same content would be one row with another run's.
  info: { title: `Notes ${run}`, version: next ? "2.0" : "1.0" },
  openapi: "3.0.3",
  paths: {
    ...(next
      ? {
          "/notes/{id}": {
            delete: {
              operationId: "deleteNote",
              parameters: [
                {
                  in: "path",
                  name: "id",
                  required: true,
                  schema: { type: "string" },
                },
              ],
              responses: answered,
            },
          },
        }
      : {
          "/me": {
            get: {
              operationId: "getMe",
              responses: answered,
              summary: "Who the key belongs to",
            },
          },
        }),
    "/notes": {
      get: {
        operationId: "listNotes",
        parameters: [{ in: "query", name: "q", schema: { type: "string" } }],
        responses: answered,
      },
      post: {
        operationId: "createNote",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                properties: { text: { type: "string" } },
                required: ["text"],
                type: "object",
              },
            },
          },
          required: true,
        },
        responses: answered,
      },
    },
  },
  security: [{ key: [] }],
});

interface Seen {
  body: string;
  key: string | undefined;
  method: string;
  url: string;
}

const seen: Seen[] = [];

// Any other key is refused; the answer repeats the key, as some services do.
const server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", () => {
    const key = req.headers["x-key"];
    seen.push({
      body: Buffer.concat(chunks).toString(),
      key: typeof key === "string" ? key : undefined,
      method: req.method ?? "",
      url: req.url ?? "",
    });
    res.setHeader("content-type", "application/json");
    if (key !== KEY) {
      res.statusCode = 401;
      res.end('{"error":"unknown key"}');
      return;
    }
    res.end(JSON.stringify({ key, method: req.method, url: req.url }));
  });
});

describe.skipIf(!DB_URL)("an API of the catalog by its description", () => {
  const admin = `api-test-${run}`;
  const itemKey = `notes_${run}`;
  let db: Db;
  let origin = "";
  let specs: typeof ApiSpecsModule;
  let catalog: typeof CatalogModule;
  let mcp: typeof McpModule;
  let item: CatalogItem;
  let itemId: string | null = null;
  let first: ApiSpecsModule.ApiSpec;

  const reload = async () => {
    const fresh = await catalog.getCatalogItem(item.id);
    if (!fresh) {
      throw new Error("the item is gone");
    }
    item = fresh;
    return fresh;
  };

  const chatTools = async () => {
    const [set] = await mcp.toolsForUser(admin, [item.id]);
    if (!set) {
      throw new Error("the chat got no tools");
    }
    return set.tools;
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = DB_URL;
    process.env.SECRETS_KEY = randomBytes(32).toString("base64");
    process.env.BETTER_AUTH_SECRET ??= randomBytes(32).toString("base64");
    process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
    await runMigrations(DB_URL as string);
    const dbModule = await import("./db");
    ({ db } = dbModule.getDb());
    specs = await import("./api-specs");
    catalog = await import("./catalog");
    mcp = await import("./mcp");
    await db.insert(user).values({
      email: `${admin}@example.test`,
      id: admin,
      locale: "ru",
      name: admin,
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    // What a failed step left: the item with its key, then the descriptions of this run.
    if (itemId) {
      await catalog.deleteCatalogItem(itemId);
    }
    await db.delete(apiSpecs).where(eq(apiSpecs.createdBy, admin));
    await db.delete(user).where(eq(user.id, admin));
    server.close();
    await once(server, "close");
  });

  it("keeps a description once, whatever its format and order of keys", async () => {
    first = await specs.importSpec(JSON.stringify(notesSpec()), admin);
    expect(first.operations.map((op) => op.name)).toEqual([
      "get_me",
      "list_notes",
      "create_note",
    ]);
    expect(first.auth).toEqual({ auth: "header", headerName: "X-Key" });
    const { paths, ...rest } = notesSpec();
    const again = await specs.importSpec(
      JSON.stringify({ paths, ...rest }, null, 2),
      admin
    );
    expect(again.id).toBe(first.id);
  });

  it("makes an API whose reads go freely and the rest ask first", async () => {
    item = await catalog.createCatalogItem({
      config: { auth: "header", headerName: "X-Key", url: `${origin}/api` },
      credentialMode: "shared",
      key: itemKey,
      title: "Notes",
      type: "http_api",
      ...catalog.apiItemFields(first),
    });
    itemId = item.id;
    expect(item.approvalPolicy).toEqual({
      create_note: "ask",
      get_me: "auto",
      list_notes: "auto",
    });
    expect(item.tools.map((tool) => tool.name)).toEqual([
      "get_me",
      "list_notes",
      "create_note",
    ]);
    // The admin's list shows the title on the row: the line under it does not repeat it.
    expect(item.tools[0]).toEqual({
      description: "GET /me",
      destructive: false,
      name: "get_me",
      readOnly: true,
      title: "Who the key belongs to",
    });
  });

  it("checks the key with a read about its owner", async () => {
    const check = async () => {
      const result = await catalog.checkCatalogItem(item, admin, "/");
      return result.health.state;
    };
    expect(await check()).toBe("auth");
    expect(seen).toEqual([]);

    await catalog.setCatalogToken(item, admin, "another-key-000");
    expect(await check()).toBe("auth");

    await catalog.setCatalogToken(item, admin, KEY);
    expect(await check()).toBe("ok");
    expect(seen.at(-1)).toMatchObject({ key: KEY, url: "/api/me" });
    const checked = await reload();
    expect(checked.health?.state).toBe("ok");
  });

  it("gives a chat the operations as tools; the key stays out of what the model sees", async () => {
    const tools = await chatTools();
    expect(new Set(Object.keys(tools))).toEqual(
      new Set([
        `${itemKey}_create_note`,
        `${itemKey}_get_me`,
        `${itemKey}_list_notes`,
      ])
    );
    const list = tools[`${itemKey}_list_notes`];
    const create = tools[`${itemKey}_create_note`];
    expect(list?.needsApproval).toBe(false);
    expect(create?.needsApproval).toBe(true);

    const found = (await list?.execute?.({ q: "milk" } as never, options)) as {
      content: { text: string }[];
    };
    expect(seen.at(-1)).toMatchObject({
      key: KEY,
      method: "GET",
      url: "/api/notes?q=milk",
    });
    const text = found.content[0]?.text ?? "";
    expect(text).toContain("/api/notes?q=milk");
    expect(text).not.toContain(KEY);
    expect(found).not.toHaveProperty("status");

    await create?.execute?.({ body: { text: "Buy milk" } } as never, options);
    expect(seen.at(-1)).toMatchObject({
      body: '{"text":"Buy milk"}',
      method: "POST",
      url: "/api/notes",
    });
  });

  it("takes a new version: the admin's choices stay, a new operation comes hidden, the old description goes", async () => {
    await catalog.updateCatalogItem(item.id, {
      approvalPolicy: { ...item.approvalPolicy, list_notes: "ask" },
    });
    const next = await specs.importSpec(JSON.stringify(notesSpec(true)), admin);
    await catalog.setItemSpec(await reload(), next, null);
    const taken = await reload();
    expect(taken.specId).toBe(next.id);
    expect(taken.approvalPolicy).toEqual({
      create_note: "ask",
      delete_note: "deny",
      list_notes: "ask",
    });
    expect(
      await db.select().from(apiSpecs).where(eq(apiSpecs.id, first.id))
    ).toEqual([]);
    expect(new Set(Object.keys(await chatTools()))).toEqual(
      new Set([`${itemKey}_create_note`, `${itemKey}_list_notes`])
    );
  });

  it("takes its description away with it", async () => {
    const { specId } = item;
    await catalog.deleteCatalogItem(item.id);
    expect(
      await db
        .select()
        .from(apiSpecs)
        .where(eq(apiSpecs.id, specId ?? ""))
    ).toEqual([]);
  });
});
