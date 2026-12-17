import { describe, expect, it } from "vitest";

import {
  SpecError,
  absoluteServers,
  canonicalJson,
  compileSpec,
  hashOf,
  parseSpecText,
} from "./api-spec";

const petStore = {
  components: {
    parameters: {
      Limit: {
        description: "How many to return",
        in: "query",
        name: "limit",
        schema: { type: "integer" },
      },
    },
    schemas: {
      Pet: {
        properties: {
          children: {
            items: { $ref: "#/components/schemas/Pet" },
            type: "array",
          },
          id: { readOnly: true, type: "integer" },
          name: { type: "string" },
          tag: { $ref: "#/components/schemas/Tag" },
        },
        required: ["id", "name"],
        type: "object",
      },
      Tag: { example: "cat", type: "string", xml: { name: "tag" } },
    },
    securitySchemes: {
      key: { in: "header", name: "X-Api-Key", type: "apiKey" },
    },
  },
  info: { title: "Pet store", version: "1.2" },
  openapi: "3.0.3",
  paths: {
    "/files": {
      post: {
        operationId: "uploadFile",
        requestBody: {
          content: { "multipart/form-data": { schema: { type: "object" } } },
          required: true,
        },
      },
    },
    "/pets": {
      get: {
        operationId: "listPets",
        parameters: [
          { $ref: "#/components/parameters/Limit" },
          { in: "header", name: "X-Api-Key", schema: { type: "string" } },
          { in: "cookie", name: "session", schema: { type: "string" } },
          {
            explode: false,
            in: "query",
            name: "tags",
            schema: { items: { type: "string" }, type: "array" },
          },
        ],
        summary: "List pets",
      },
      post: {
        operationId: "createPet",
        requestBody: {
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Pet" },
            },
          },
          required: true,
        },
        summary: "Create a pet",
      },
    },
    "/pets/{petId}": {
      delete: { operationId: "deletePet" },
      get: {
        deprecated: true,
        description: "Returns a pet by its id.",
        operationId: "getPet",
        summary: "A pet",
      },
      parameters: [
        {
          in: "path",
          name: "petId",
          required: true,
          schema: { type: "string" },
        },
      ],
      post: { "x-metobe-read-only": true },
    },
  },
  security: [{ key: [] }],
  servers: [
    {
      url: "https://{region}.example.com/v1",
      variables: { region: { default: "eu" } },
    },
  ],
};

const byName = (spec: ReturnType<typeof compileSpec>, name: string) => {
  const op = spec.operations.find((o) => o.name === name);
  if (!op) {
    throw new Error(
      `no ${name} in ${spec.operations.map((o) => o.name).join(", ")}`
    );
  }
  return op;
};

/** A description with a note on signing in. */
const withNote = (note: unknown) => ({
  info: { title: "x", version: "1", "x-metobe-auth": note },
  openapi: "3.1.0",
  paths: { "/a": { get: {} } },
});

/** A description of `count` bare operations. */
const withOperations = (count: number) =>
  compileSpec({
    info: { title: "x", version: "1" },
    openapi: "3.1.0",
    paths: Object.fromEntries(
      Array.from({ length: count }, (_, i) => [
        `/m${i}`,
        { post: { operationId: `m${i}` } },
      ])
    ),
  });

describe("compileSpec", () => {
  it("compiles OpenAPI 3.0 operations into tools", () => {
    const spec = compileSpec(petStore);
    expect(spec.title).toBe("Pet store");
    expect(spec.version).toBe("1.2");
    expect(spec.servers).toEqual(["https://eu.example.com/v1"]);
    expect(spec.auth).toEqual({ auth: "header", headerName: "X-Api-Key" });
    expect(spec.operations.map((o) => o.name).toSorted()).toEqual([
      "create_pet",
      "delete_pet",
      "get_pet",
      "list_pets",
      "post_pets_pet_id",
    ]);
    expect(spec.warnings).toContainEqual({
      code: "skipped_body",
      where: "POST /files",
    });
  });

  it("leaves the key and cookies to the app, keeps the rest of the parameters", () => {
    const list = byName(compileSpec(petStore), "list_pets");
    expect(list.params).toEqual([
      { in: "query", key: "limit", name: "limit", required: false },
      {
        explode: false,
        in: "query",
        key: "tags",
        name: "tags",
        required: false,
      },
    ]);
    expect(list.inputSchema).toEqual({
      additionalProperties: false,
      properties: {
        limit: { description: "How many to return", type: "integer" },
        tags: { items: { type: "string" }, type: "array" },
      },
      type: "object",
    });
    expect(list.readOnly).toBe(true);
    expect(list.title).toBe("List pets");
    expect(list.description).toBe("List pets\n\nGET /pets");
  });

  it("inlines references, stops at a cycle and drops what only the API writes", () => {
    const create = byName(compileSpec(petStore), "create_pet");
    expect(create.body).toEqual({ required: true, type: "json" });
    expect(create.inputSchema.required).toEqual(["body"]);
    const { body } = create.inputSchema.properties as Record<string, unknown>;
    expect(body).toEqual({
      properties: {
        // A pet inside a pet is «any value»: the cycle stops at its first turn.
        children: { items: {}, type: "array" },
        name: { type: "string" },
        tag: { examples: ["cat"], type: "string" },
      },
      required: ["name"],
      type: "object",
    });
    expect(create.readOnly).toBe(false);
    expect(create.destructive).toBe(false);
  });

  it("takes path-level parameters, the read-only mark and DELETE as destructive", () => {
    const spec = compileSpec(petStore);
    const get = byName(spec, "get_pet");
    expect(get.params).toEqual([
      { in: "path", key: "petId", name: "petId", required: true },
    ]);
    expect(get.description).toBe(
      "Deprecated. A pet\n\nReturns a pet by its id.\n\nGET /pets/{petId}"
    );
    expect(byName(spec, "delete_pet").destructive).toBe(true);
    const marked = byName(spec, "post_pets_pet_id");
    expect(marked.readOnly).toBe(true);
    expect(marked.destructive).toBe(false);
  });

  it("brings Swagger 2.0 up: servers, form bodies, csv arrays, query keys", () => {
    const spec = compileSpec({
      basePath: "/api",
      host: "api.example.com",
      info: { title: "Notes", version: "2" },
      paths: {
        "/notes.add": {
          post: {
            consumes: ["application/x-www-form-urlencoded"],
            operationId: "notes.add",
            parameters: [
              { in: "formData", name: "TEXT", required: true, type: "string" },
            ],
          },
        },
        "/notes.list": {
          get: {
            operationId: "notes.list",
            parameters: [
              {
                collectionFormat: "csv",
                in: "query",
                items: { type: "string" },
                name: "select",
                type: "array",
              },
              { in: "query", name: "filter[ID]", type: "integer" },
            ],
          },
        },
      },
      schemes: ["https"],
      securityDefinitions: {
        token: { in: "query", name: "auth", type: "apiKey" },
      },
      swagger: "2.0",
    });
    expect(spec.servers).toEqual(["https://api.example.com/api"]);
    expect(spec.auth).toEqual({ auth: "query", queryName: "auth" });
    const list = byName(spec, "notes_list");
    expect(list.params).toEqual([
      {
        explode: false,
        in: "query",
        key: "select",
        name: "select",
        required: false,
        style: "form",
      },
      { in: "query", key: "filter_ID", name: "filter[ID]", required: false },
    ]);
    const add = byName(spec, "notes_add");
    expect(add.body).toEqual({ required: false, type: "form" });
    expect(
      (add.inputSchema.properties as Record<string, unknown>).body
    ).toEqual({
      properties: { TEXT: { type: "string" } },
      required: ["TEXT"],
      type: "object",
    });
  });

  it("names operations without an id by method and path, short and unique", () => {
    const long = `/${"very-long-segment/".repeat(6)}items`;
    const spec = compileSpec({
      info: { title: "x", version: "1" },
      openapi: "3.1.0",
      paths: {
        "/a-b": { get: {} },
        "/a_b": { get: {} },
        [long]: { get: {} },
        "/{id}/x": { get: {} },
      },
      security: [],
    });
    const names = spec.operations.map((o) => o.name);
    expect(names.slice(0, 2)).toEqual(["get_a_b", "get_a_b_2"]);
    expect(names[2]?.length).toBeLessThanOrEqual(39);
    expect(names[2]).toMatch(/^get_very_long_segment.*_[0-9a-f]{6}$/u);
    // A path variable without a parameter is still asked for.
    expect(spec.operations[3]?.params).toEqual([
      { in: "path", key: "id", name: "id", required: true },
    ]);
    expect(spec.auth).toEqual({ auth: "none" });
  });

  it("takes the way to sign in and how to get the key from info.x-metobe-auth", () => {
    expect(
      compileSpec(
        withNote({
          auth: "path",
          help: " Create a webhook. ",
          helpUrl: "https://example.com/docs",
        })
      ).auth
    ).toEqual({
      auth: "path",
      help: "Create a webhook.",
      helpUrl: "https://example.com/docs",
    });
    // Only the text: the way stays what the schemes say. A link that is not http(s), or an unknown way, is dropped.
    expect(compileSpec(withNote({ help: "Ask the admin" })).auth).toEqual({
      auth: "none",
      help: "Ask the admin",
    });
    expect(
      compileSpec(
        withNote({ auth: "magic", helpUrl: "ftp://example.com/docs" })
      ).auth
    ).toEqual({ auth: "none" });
  });

  it("knows how to sign in to Bitrix24 by its address or title, unless the description says its own way", () => {
    const paths = { "/a": { post: {} } };
    const byServer = compileSpec({
      info: { title: "x", version: "1" },
      openapi: "3.1.0",
      paths,
      servers: [
        {
          url: "https://{portal}/rest",
          variables: { portal: { default: "example.bitrix24.ru" } },
        },
      ],
    });
    expect(byServer.auth).toMatchObject({
      auth: "path",
      helpUrl:
        "https://apidocs.bitrix24.ru/local-integrations/local-webhooks.html",
    });
    expect(byServer.auth?.help).toContain("Входящий вебхук");
    const byTitle = compileSpec({
      info: { title: "Битрикс24", version: "1" },
      openapi: "3.1.0",
      paths,
    });
    expect(byTitle.auth?.auth).toBe("path");
    expect(
      compileSpec({
        info: {
          title: "Битрикс24",
          version: "1",
          "x-metobe-auth": { help: "Own" },
        },
        openapi: "3.1.0",
        paths,
      }).auth
    ).toEqual({ auth: "none", help: "Own" });
    expect(
      compileSpec({
        info: { title: "x", version: "1" },
        openapi: "3.1.0",
        paths,
        servers: [{ url: "https://notbitrix24.example.com" }],
      }).auth
    ).toEqual({ auth: "none" });
  });

  it("says what it cannot use: another file, OAuth", () => {
    const spec = compileSpec({
      components: {
        securitySchemes: {
          oauth: { flows: {}, type: "oauth2" },
        },
      },
      info: { title: "x", version: "1" },
      openapi: "3.1.0",
      paths: {
        "/a": {
          post: {
            requestBody: {
              content: {
                "application/json": { schema: { $ref: "other.yaml#/Thing" } },
              },
            },
          },
        },
      },
    });
    expect(spec.auth).toEqual({ auth: "bearer" });
    expect(spec.warnings).toEqual([
      { code: "external_ref", where: "other.yaml#/Thing" },
      { code: "oauth" },
    ]);
  });

  it("takes a platform's thousands of operations and leaves out the rest past the cap", () => {
    expect(withOperations(2200).operations).toHaveLength(2200);
    expect(withOperations(2200).warnings).toEqual([]);
    const over = withOperations(3001);
    expect(over.operations).toHaveLength(3000);
    expect(over.warnings).toEqual([{ code: "too_many" }]);
  });

  it("refuses what is not OpenAPI or has nothing to call", () => {
    expect(() => compileSpec({ hello: "world" })).toThrow(SpecError);
    expect(() =>
      compileSpec({
        info: { title: "x", version: "1" },
        openapi: "3.1.0",
        paths: {},
      })
    ).toThrow("no_operations");
  });
});

describe("parseSpecText", () => {
  it("reads JSON and YAML into the same canonical content", () => {
    const json =
      '{"openapi":"3.1.0","info":{"version":"1","title":"x"},"paths":{}}';
    const yaml =
      "openapi: 3.1.0\ninfo:\n  title: x\n  version: '1'\npaths: {}\n";
    const a = canonicalJson(parseSpecText(json));
    const b = canonicalJson(parseSpecText(yaml));
    expect(a).toBe(b);
    expect(hashOf(a)).toHaveLength(64);
  });

  it("refuses text that is neither", () => {
    expect(() => parseSpecText("{ not json")).toThrow("parse");
  });
});

describe("absoluteServers", () => {
  it("resolves a relative server against the description's link", () => {
    expect(
      absoluteServers(
        ["/v2", "https://a.example.com/"],
        "https://docs.example.com/openapi.json"
      )
    ).toEqual(["https://docs.example.com/v2", "https://a.example.com"]);
    expect(absoluteServers(["/v2"])).toEqual([]);
  });
});
