import "server-only";
import type { ApiSpecSummary } from "@metobe/contracts/api-specs";
import { API_SPEC_MAX_BYTES } from "@metobe/contracts/api-specs";
import { apiSpecs, catalogItems } from "@metobe/db/schema/catalog";
import type { ApiSpec } from "@metobe/db/schema/catalog";
import { and, eq, lt, sql } from "drizzle-orm";
import { gzipSync, strToU8 } from "fflate";

import {
  COMPILER_VERSION,
  SpecError,
  absoluteServers,
  canonicalJson,
  compileSpec,
  hashOf,
  parseSpecText,
} from "./api-spec";
import { getDb } from "./db";
import { fetchFor } from "./net";

export type { ApiSpec } from "@metobe/db/schema/catalog";

// The APIs' descriptions (ARCH §17.8): one row per content, shared by every API of the catalog that uses it. Taken
// by link or as a file, compiled once; a row is never changed — a new version is a new row — and goes when no item
// uses it any more.

/** A description by link: as the admin's catalog reaches any address (the routes of §18 apply), up to the cap. */
export const fetchSpecText = async (url: string) => {
  const fetch = await fetchFor(null, url);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        accept: "application/json, application/yaml, text/yaml, */*;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new SpecError("fetch");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => null);
    throw new SpecError("fetch");
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- a stream is read in order
    const { done, value } = reader ? await reader.read() : { done: true };
    if (done || !value) {
      break;
    }
    total += value.byteLength;
    if (total > API_SPEC_MAX_BYTES) {
      // oxlint-disable-next-line no-await-in-loop -- the last step of the loop
      await reader?.cancel().catch(() => null);
      throw new SpecError("too_big");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
};

/** A description no item took up within a day (the form was left) goes with the next one taken. */
const forgetAbandoned = async () => {
  const { db } = getDb();
  await db
    .delete(apiSpecs)
    .where(
      and(
        lt(apiSpecs.createdAt, sql`now() - interval '1 day'`),
        sql`not exists (select 1 from ${catalogItems} where ${catalogItems.specId} = ${apiSpecs.id})`
      )
    );
};

/**
 * Takes a description: the row of the same content when there is one, else a new one, compiled. Throws `SpecError`
 * for text that is not a description this app can use.
 */
export const importSpec = async (text: string, userId: string) => {
  if (Buffer.byteLength(text) > API_SPEC_MAX_BYTES) {
    throw new SpecError("too_big");
  }
  const parsed = parseSpecText(text);
  const canonical = canonicalJson(parsed);
  const hash = hashOf(canonical);
  const { db } = getDb();
  const same = and(
    eq(apiSpecs.hash, hash),
    eq(apiSpecs.compiler, COMPILER_VERSION)
  );
  const [existing] = await db.select().from(apiSpecs).where(same).limit(1);
  if (existing) {
    // Taken again: not «left» for another day, whoever took it first.
    const [touched] = await db
      .update(apiSpecs)
      .set({ createdAt: new Date() })
      .where(eq(apiSpecs.id, existing.id))
      .returning();
    return touched ?? existing;
  }
  const compiled = compileSpec(parsed);
  await forgetAbandoned().catch((error: unknown) =>
    console.error("api: could not forget old descriptions", error)
  );
  const [row] = await db
    .insert(apiSpecs)
    .values({
      auth: compiled.auth,
      compiler: COMPILER_VERSION,
      createdBy: userId,
      hash,
      operations: compiled.operations,
      servers: compiled.servers,
      source: gzipSync(strToU8(canonical)),
      title: compiled.title,
      version: compiled.version,
      warnings: compiled.warnings,
    })
    .onConflictDoNothing({ target: [apiSpecs.hash, apiSpecs.compiler] })
    .returning();
  if (row) {
    return row;
  }
  // Taken at the same moment by someone else.
  const [taken] = await db.select().from(apiSpecs).where(same).limit(1);
  if (!taken) {
    throw new Error("the description was not saved");
  }
  return taken;
};

// A row never changes, so a chat keeps it once read.
const specs = new Map<string, Promise<ApiSpec | null>>();

/** The row, read once; a miss or a failure is not kept. */
const readSpec = async (id: string) => {
  try {
    const { db } = getDb();
    const [row] = await db
      .select()
      .from(apiSpecs)
      .where(eq(apiSpecs.id, id))
      .limit(1);
    if (!row) {
      specs.delete(id);
    }
    return row ?? null;
  } catch (error) {
    specs.delete(id);
    throw error;
  }
};

export const getSpec = (id: string) => {
  let spec = specs.get(id);
  if (!spec) {
    spec = readSpec(id);
    specs.set(id, spec);
  }
  return spec;
};

/** A description no item uses any more goes. */
export const forgetSpec = async (id: string) => {
  const { db } = getDb();
  await db
    .delete(apiSpecs)
    .where(
      and(
        eq(apiSpecs.id, id),
        sql`not exists (select 1 from ${catalogItems} where ${catalogItems.specId} = ${id})`
      )
    );
  specs.delete(id);
};

/** What the settings show of a description; its servers resolved against the link it came from. */
export const specSummary = (
  spec: ApiSpec,
  specUrl?: string
): ApiSpecSummary => ({
  auth: spec.auth,
  createdAt: spec.createdAt.toISOString(),
  id: spec.id,
  operations: spec.operations.length,
  servers: absoluteServers(spec.servers, specUrl),
  title: spec.title,
  version: spec.version,
  warnings: spec.warnings,
});
