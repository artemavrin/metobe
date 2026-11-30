import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { makeKeys } from "./fixtures.ts";
import { Installation, newRow } from "./installation.ts";
import { BUILT_IN_NODE_URL, keyringFor, nodeUrl, readBuildFlags } from "./keys.ts";
import { signLicense, verifyLicense } from "./token.ts";
import type { License } from "./token.ts";

const keys = makeKeys();
const prodFlags = { devLicense: false, releasedAt: "2026-11-25T00:00:00Z" };
const devFlags = { ...prodFlags, devLicense: true };
const ring = keyringFor(keys.list, prodFlags);

const license = (over: Partial<License> = {}): License => ({
  holders: ["h1", "h2"],
  holdersVersion: 3,
  installationId: "inst-1",
  issuedAt: "2026-12-01T09:00:00.000Z",
  limits: null,
  nonce: "n1",
  organizationId: "org-1",
  paidUntil: "2026-12-31T21:00:00.000Z",
  perpetual: true,
  scheme: "self_hosted",
  seats: 10,
  status: "active",
  trial: false,
  updatesUntil: "2027-12-01T00:00:00.000Z",
  v: 1,
  ...over,
});

const good = signLicense(license(), "node-2", keys.prod.privateKey);
const errorOf = (token: string) => {
  const r = verifyLicense(token, ring);
  return r.ok ? "ok" : r.error;
};
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");

describe("signature", () => {
  it("accepts a token signed by the current key and by the next key", () => {
    expect(verifyLicense(good, ring).ok).toBe(true);
    const next = signLicense(license(), "node-3", keys.next.privateKey);
    expect(verifyLicense(next, ring).ok).toBe(true);
  });

  it("rejects an edited payload (more seats) with the old signature", () => {
    const [h, , s] = good.split(".");
    const forged = `${h}.${b64(license({ seats: 500 }))}.${s}`;
    expect(verifyLicense(forged, ring)).toEqual({ error: "bad-signature", ok: false });
  });

  it("rejects an edited paidUntil", () => {
    const [h, , s] = good.split(".");
    const forged = `${h}.${b64(license({ paidUntil: "2099-01-01T00:00:00Z" }))}.${s}`;
    expect(verifyLicense(forged, ring).ok).toBe(false);
  });

  it("rejects a token signed by a stranger's key under our kid", () => {
    const stranger = generateKeyPairSync("ed25519");
    const forged = signLicense(license(), "node-2", stranger.privateKey);
    expect(verifyLicense(forged, ring)).toEqual({ error: "bad-signature", ok: false });
  });

  it("rejects an unknown kid", () => {
    const stranger = generateKeyPairSync("ed25519");
    const forged = signLicense(license(), "node-9", stranger.privateKey);
    expect(verifyLicense(forged, ring)).toEqual({ error: "unknown-kid", ok: false });
  });

  it("rejects a revoked kid even with a valid signature (leaked old key)", () => {
    const leaked = signLicense(license(), "node-1", keys.old.privateKey);
    expect(verifyLicense(leaked, ring)).toEqual({ error: "revoked-kid", ok: false });
  });

  it("rejects alg none, HS256 and a wrong typ", () => {
    const [, body] = good.split(".");
    for (const header of [
      { alg: "none", kid: "node-2", typ: "metobe-license" },
      { alg: "HS256", kid: "node-2", typ: "metobe-license" },
      { alg: "EdDSA", kid: "node-2", typ: "JWT" },
      { alg: "EdDSA", typ: "metobe-license" },
    ]) {
      const head = b64(header);
      const sig = sign(null, Buffer.from(`${head}.${body}`), keys.prod.privateKey).toString("base64url");
      expect(verifyLicense(`${head}.${body}.${sig}`, ring)).toEqual({ error: "bad-header", ok: false });
      expect(verifyLicense(`${head}.${body}.`, ring).ok).toBe(false);
    }
  });

  it("rejects malformed tokens: parts, alphabet, signature length", () => {
    const [h, p, s] = good.split(".");
    expect(errorOf(`${h}.${p}`)).toBe("malformed");
    expect(errorOf(`${h}.${p}.${s}.x`)).toBe("malformed");
    expect(errorOf(`${h}.${p}!.${s}`)).toBe("bad-signature");
    expect(errorOf(`${h}.${p}.${s?.slice(0, 40)}`)).toBe("bad-signature");
    expect(errorOf(`${h}=.${p}.${s}`)).toBe("bad-header");
  });

  it("rejects a properly signed payload of the wrong shape (holders over seats)", () => {
    const bad = signLicense(license({ holders: ["a", "b", "c"], seats: 2 }), "node-2", keys.prod.privateKey);
    expect(errorOf(bad)).toBe("bad-payload");
  });
});

describe("dev flag (METOBE_DEV_LICENSE)", () => {
  const devToken = signLicense(license(), "dev-1", keys.dev.privateKey);

  it("test key is not accepted by a production image", () => {
    expect(verifyLicense(devToken, ring)).toEqual({ error: "unknown-kid", ok: false });
  });

  it("test key is accepted by a dev-flag image", () => {
    expect(verifyLicense(devToken, keyringFor(keys.list, devFlags)).ok).toBe(true);
  });

  it("METOBE_NODE_URL is ignored without the flag", () => {
    const env = { METOBE_NODE_URL: "https://node-mock.test" };
    expect(nodeUrl(env, prodFlags)).toBe(BUILT_IN_NODE_URL);
    expect(nodeUrl(env, devFlags)).toBe("https://node-mock.test");
  });

  it("the flag comes only from the build flags file, and only as literal true", () => {
    const dir = mkdtempSync(join(tmpdir(), "s29-flags-"));
    const file = join(dir, "flags.json");
    for (const [raw, dev] of [
      [{ devLicense: true, releasedAt: "2026-11-25T00:00:00Z" }, true],
      [{ devLicense: "1", releasedAt: "2026-11-25T00:00:00Z" }, false],
      [{ devLicense: 1, releasedAt: "2026-11-25T00:00:00Z" }, false],
      [{ releasedAt: "2026-11-25T00:00:00Z" }, false],
    ] as const) {
      writeFileSync(file, JSON.stringify(raw));
      expect(readBuildFlags(file).devLicense).toBe(dev);
    }
    // An env var does not exist as an input at all: readBuildFlags does not look at process.env.
    process.env.METOBE_DEV_LICENSE = "1";
    writeFileSync(file, JSON.stringify({ releasedAt: "2026-11-25T00:00:00Z" }));
    expect(readBuildFlags(file).devLicense).toBe(false);
    delete process.env.METOBE_DEV_LICENSE;
    writeFileSync(file, JSON.stringify({ devLicense: false }));
    expect(() => readBuildFlags(file)).toThrow(/releasedAt/u);
  });
});

describe("accepting a license on the server (§21.3)", () => {
  const make = () => {
    const row = newRow();
    row.id = "inst-1";
    row.key = generateKeyPairSync("ed25519").privateKey;
    const inst = new Installation({
      clock: { mono: () => 0, wall: () => Date.parse("2026-12-01T10:00:00Z") },
      keyring: ring,
      nodeDispatcher: undefined as never,
      nodeUrl: "",
      releasedAt: prodFlags.releasedAt,
      row,
    });
    return { inst, row };
  };
  const at = (issuedAt: string, over: Partial<License> = {}) =>
    signLicense(license({ issuedAt, ...over }), "node-2", keys.prod.privateKey);

  it("rejects another installation's license", () => {
    const { inst } = make();
    expect(inst.accept(signLicense(license({ installationId: "inst-2" }), "node-2", keys.prod.privateKey))).toEqual({
      error: "other-installation",
      ok: false,
    });
  });

  it("rejects an older license (issuedAt earlier than the current)", () => {
    const { inst } = make();
    expect(inst.accept(at("2026-12-10T00:00:00Z")).ok).toBe(true);
    expect(inst.accept(at("2026-12-01T00:00:00Z", { paidUntil: "2027-06-30T21:00:00Z" }))).toEqual({
      error: "older",
      ok: false,
    });
    expect(inst.accept(at("2026-12-10T00:00:00Z")).ok).toBe(true); // same issuedAt: repeat of a lost answer
    expect(inst.accept(at("2026-12-11T00:00:00Z")).ok).toBe(true);
  });

  it("a license edited in the DB is not trusted after restart", () => {
    const { inst, row } = make();
    expect(inst.accept(at("2026-12-10T00:00:00Z")).ok).toBe(true);
    const [h, , s] = (row.license ?? "").split(".");
    row.license = `${h}.${b64(license({ issuedAt: "2026-12-10T00:00:00Z", seats: 99 }))}.${s}`;
    const restarted = new Installation({
      clock: { mono: () => 0, wall: () => Date.parse("2026-12-11T00:00:00Z") },
      keyring: ring,
      nodeDispatcher: undefined as never,
      nodeUrl: "",
      releasedAt: prodFlags.releasedAt,
      row,
    });
    expect(restarted.license).toBeNull();
    expect(restarted.state().state).toBe("not-activated");
  });
});
