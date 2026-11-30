import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DAY } from "./clock.ts";
import { T0, makeWorld } from "./fixtures.ts";
import type { World } from "./fixtures.ts";
import {
  LOCAL_LLM,
  PROVIDER,
  close,
  httpConnectProxy,
  listen,
  localHttpMock,
  providerMock,
  socks5Proxy,
} from "./mocks.ts";
import { probeDate, timeDispatcher } from "./net-time.ts";

const run = promisify(execFile);

let w: World;
let roguePort: number;
let rogue: ReturnType<typeof providerMock>;
let local: ReturnType<typeof localHttpMock>;
let localPort: number;

beforeAll(async () => {
  w = await makeWorld();
  rogue = providerMock({ cert: w.pki.rogueCert, key: w.pki.rogueKey }, () => T0 - 300 * DAY);
  roguePort = await listen(rogue);
  local = localHttpMock(() => T0 - 300 * DAY);
  localPort = await listen(local);
});

afterAll(async () => {
  await w.stop();
  await close(rogue);
  await close(local);
});

const providerPort = () => Number(new URL(w.providerUrl).port);

describe("Date from a provider over HTTPS (§21.3)", () => {
  it("a verified HTTPS answer from an allowlisted host gives the time", async () => {
    const r = await probeDate(w.providerUrl, w.policy, timeDispatcher(w.policy));
    expect(r).toMatchObject({ host: PROVIDER, ok: true });
    expect(r.ok && Math.abs(r.date - w.t.now)).toBeLessThan(1000);
  });

  it("a certificate not from a trusted root is not counted", async () => {
    const r = await probeDate(`https://${PROVIDER}:${roguePort}/v1/models`, w.policy, timeDispatcher(w.policy));
    expect(r).toMatchObject({ ok: false, reason: "tls" });
  });

  it("a local model over HTTP is not counted", async () => {
    const r = await probeDate(`http://${LOCAL_LLM}:${localPort}/v1/models`, w.policy, timeDispatcher(w.policy));
    expect(r).toEqual({ ok: false, reason: "not-https" });
  });

  it("an HTTPS host outside the allowlist is not counted even with a valid certificate", async () => {
    // The admin's own openai-compatible server with a real certificate (here: same test CA).
    const r = await probeDate(`https://${LOCAL_LLM}:${providerPort()}/v1/models`, w.policy, timeDispatcher(w.policy));
    expect(r).toEqual({ ok: false, reason: "host-not-allowed" });
  });

  it("works through an HTTP CONNECT proxy and through SOCKS5 (§18), TLS end to end", async () => {
    const ports = new Map([[PROVIDER, providerPort()]]);
    const http = httpConnectProxy(ports);
    const socks = socks5Proxy(ports);
    const httpPort = await listen(http.server);
    const socksPort = await listen(socks.server);
    try {
      for (const proxy of [
        { host: "127.0.0.1", port: httpPort, type: "http" as const },
        { host: "127.0.0.1", port: socksPort, type: "socks5h" as const },
      ]) {
        const d = timeDispatcher(w.policy, proxy);
        const r = await probeDate(w.providerUrl, w.policy, d);
        expect(r).toMatchObject({ ok: true });
        await d.close();
      }
      expect(http.seen).toEqual([`${PROVIDER}:${providerPort()}`]);
      expect(socks.seen).toEqual([`${PROVIDER}:${providerPort()}`]);
      // A TLS interceptor behind the proxy: rogue certificate → not counted.
      ports.set(PROVIDER, roguePort);
      const d = timeDispatcher(w.policy, { host: "127.0.0.1", port: httpPort, type: "http" });
      expect(await probeDate(w.providerUrl, w.policy, d)).toMatchObject({ ok: false, reason: "tls" });
      await d.close();
    } finally {
      await close(http.server);
      await close(socks.server);
    }
  });
});

describe("TLS env vars an admin can put into compose.yml", () => {
  const child = async (port: number, mode: "app" | "probe", env: Record<string, string>) => {
    const { stdout } = await run(process.execPath, [join(import.meta.dirname, "tls-env-probe.mjs"), String(port), mode], {
      cwd: join(import.meta.dirname, ".."),
      env: { ...process.env, ...env },
    });
    return JSON.parse(stdout.trim().split("\n").at(-1) ?? "{}") as { ok: boolean; code?: string };
  };
  const TLS_REFUSED = { code: expect.stringMatching(/CERT|SIGN|SELF/u), ok: false };

  it("NODE_EXTRA_CA_CERTS: the chat's default TLS trusts a mock provider; the probe does not", async () => {
    const caPath = join(w.pki.dir, "ca.pem");
    writeFileSync(caPath, w.pki.ca);
    const env = { NODE_EXTRA_CA_CERTS: caPath };
    expect(await child(providerPort(), "app", env)).toMatchObject({ ok: true });
    expect(await child(providerPort(), "probe", env)).toMatchObject(TLS_REFUSED);
  });

  it("NODE_TLS_REJECT_UNAUTHORIZED=0: the chat's default TLS takes a self-signed mock; the probe does not", async () => {
    const env = { NODE_TLS_REJECT_UNAUTHORIZED: "0" };
    expect(await child(roguePort, "app", env)).toMatchObject({ ok: true });
    expect(await child(roguePort, "probe", env)).toMatchObject(TLS_REFUSED);
  });

  it("without those vars both refuse the mock (baseline)", async () => {
    expect(await child(providerPort(), "app", {})).toMatchObject(TLS_REFUSED);
    expect(await child(roguePort, "app", {})).toMatchObject(TLS_REFUSED);
  });
});
