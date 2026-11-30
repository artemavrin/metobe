import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { DAY, HOUR, MINUTE } from "./clock.ts";
import { RELEASED_AT, T0, makeWorld, monthEnd } from "./fixtures.ts";
import type { World } from "./fixtures.ts";
import { Installation, RETRY_AFTER, newRow } from "./installation.ts";
import { keyringFor } from "./keys.ts";
import type { InstallationRow } from "./installation.ts";
import { LOCAL_LLM, NODE_HOST, close, httpConnectProxy, listen, localHttpMock, socks5Proxy } from "./mocks.ts";
import { timeDispatcher } from "./net-time.ts";
import { verifyLicense } from "./token.ts";

// End to end against the node mock over HTTPS. True time is virtual (w.t.now); the server's clocks follow it
// unless a test bends them.

let w: World;
const DEC_END = monthEnd(2026, 12); // 2026-12-31T21:00Z — 00:00 Jan 1 in UTC+3
const JAN_END = monthEnd(2027, 1);
const LIMITS = { currency: "USD", fiveHours: 1, week: 5 };

beforeAll(async () => {
  w = await makeWorld();
});
afterAll(async () => {
  await w.stop();
});
beforeEach(() => {
  w.t.now = T0;
  w.wall.offset = 0;
  w.wall.frozenAt = null;
  w.mono.frozen = false;
  w.node.closed = false;
});

const paidClient = async (paidUntil = DEC_END) => {
  const { code, orgId } = w.node.createClient({ paidUntil, seats: 10 });
  const inst = w.installation();
  expect(await inst.activate(code)).toEqual({ ok: true });
  return { code, inst, orgId };
};

/** Runs node-sync on its own schedule until `until` (true time). Returns the moments it ran. */
const runSchedule = async (inst: Installation, until: number, onTick?: (t: number) => void) => {
  const runs: number[] = [];
  for (;;) {
    const next = inst.nextSyncAt(() => 0.5);
    // The schedule is in license time; the test world moves true time by the same delta.
    const delta = next - inst.now();
    if (w.t.now + delta > until) {
      w.advance(until - w.t.now);
      return runs;
    }
    w.advance(delta);
    onTick?.(w.t.now);
    await inst.sync();
    runs.push(w.t.now);
  }
};

const copyRow = (row: InstallationRow): InstallationRow => ({ ...row });

describe("activation", () => {
  it("a paid client activates and works; the license is the node's, for this installation", async () => {
    const { inst } = await paidClient();
    expect(inst.state()).toEqual({ paidUntil: Date.parse(DEC_END), state: "working" });
    expect(inst.license).toMatchObject({ perpetual: true, seats: 10, status: "active", trial: false });
    expect(inst.license?.installationId).toBe(inst.row.id);
  });

  it("an unpaid client without a trial does not activate", async () => {
    const { code } = w.node.createClient({ seats: 3 });
    const inst = w.installation();
    expect(await inst.activate(code)).toEqual({ error: "not-paid", ok: false });
    expect(inst.state().state).toBe("not-activated");
  });

  it("a wrong code does not activate", async () => {
    const inst = w.installation();
    expect(await inst.activate("AAAAAAAAAAAAAAAAAAAAAA")).toEqual({ error: "bad-code", ok: false });
  });
});

describe("node silent: works until paidUntil, off exactly at it", () => {
  it("firewall from day one: working at paidUntil − 1 ms, off at paidUntil, no chat and no data", async () => {
    const { inst } = await paidClient();
    w.node.closed = true;
    const runs = await runSchedule(inst, Date.parse(DEC_END) - 1);
    expect(runs.length).toBeGreaterThan(30); // daily, then hourly in the last day
    expect(inst.failures).toBeGreaterThan(0);
    expect(inst.state().state).toBe("working");
    expect(inst.check("chat").ok).toBe(true);
    w.advance(1);
    expect(inst.state()).toMatchObject({ reason: "unpaid", state: "off" });
    expect(inst.check("chat")).toEqual({ code: "license-off", ok: false, status: 403 });
    expect(inst.check("read").ok).toBe(false);
    expect(inst.check("export").ok).toBe(false);
    expect(inst.check("license-screen").ok).toBe(true);
  });

  it("retries 15 min, 1 h, 4 h, then hourly in the last day before paidUntil", async () => {
    const { inst } = await paidClient();
    w.node.closed = true;
    const gaps: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const next = inst.nextSyncAt(() => 0);
      gaps.push(next - inst.now());
      w.advance(next - inst.now());
      await inst.sync();
    }
    expect(gaps.slice(1)).toEqual([...RETRY_AFTER]);
    w.t.now = Date.parse(DEC_END) - 5 * HOUR;
    expect(inst.nextSyncAt(() => 0) - inst.now()).toBe(HOUR);
  });

  it("paid on the node while the server is off → the server comes back within an hour", async () => {
    const { inst, orgId } = await paidClient();
    await runSchedule(inst, Date.parse(DEC_END) + 5 * HOUR);
    expect(inst.state().state).toBe("off");
    const paidAt = w.t.now + 17 * MINUTE;
    let marked = false;
    let workingAt: number | null = null;
    const runs = await runSchedule(inst, paidAt + 3 * HOUR, (t) => {
      if (!marked && t >= paidAt) {
        w.node.markPaid(orgId, JAN_END);
        marked = true;
      }
    });
    for (const t of runs) {
      if (t >= paidAt && workingAt === null) {
        workingAt = t;
      }
    }
    // The first sync after the mark is at most an hour later — and brings the new license.
    expect(workingAt).not.toBeNull();
    expect((workingAt ?? 0) - paidAt).toBeLessThanOrEqual(HOUR);
    expect(inst.state()).toEqual({ paidUntil: Date.parse(JAN_END), state: "working" });
  });
});

describe("clock back and DB rollback", () => {
  it("clock set back with the node silent: off at paidUntil all the same (process keeps running)", async () => {
    const { inst } = await paidClient();
    w.node.closed = true;
    inst.now();
    w.wall.offset = -60 * DAY;
    await runSchedule(inst, Date.parse(DEC_END) + HOUR);
    expect(inst.state()).toMatchObject({ reason: "unpaid", state: "off" });
  });

  it("clock set back + restart, no net time: now stands at time_high — work extended (limit)", async () => {
    const { inst } = await paidClient();
    w.node.closed = true;
    await runSchedule(inst, Date.parse(DEC_END) - DAY);
    w.wall.offset = -60 * DAY;
    w.mono.value = 0;
    const restarted = w.installation(inst.row);
    w.advance(3 * DAY);
    expect(restarted.state().state).toBe("working"); // true time is past paidUntil
  });

  it("clock and DB rolled back, node closed: one Date from the provider mock turns it off", async () => {
    const { inst } = await paidClient();
    const snapshot = copyRow(inst.row);
    w.node.closed = true;
    await runSchedule(inst, Date.parse(DEC_END) + 2 * DAY);
    expect(inst.state().state).toBe("off");
    // Roll back: DB from the snapshot, wall clock to the snapshot day, restart.
    w.wall.offset = T0 - w.t.now;
    w.mono.value = 0;
    const restored = w.installation(copyRow(snapshot));
    expect(restored.state().state).toBe("working"); // before any provider answer
    // The admin's local model and an intercepted provider do not count.
    const local = localHttpMock(() => T0);
    const localPort = await listen(local);
    expect(await restored.probeTime(`http://${LOCAL_LLM}:${localPort}/v1/models`)).toMatchObject({ ok: false });
    await close(local);
    expect(restored.state().state).toBe("working");
    // The public provider's Date: true time.
    expect(await restored.probeTime(w.providerUrl)).toMatchObject({ ok: true });
    expect(restored.state()).toMatchObject({ reason: "unpaid", state: "off" });
    expect(restored.clock.clockSkew()).toBe(true);
    // Persisted: another restart still knows (time_net in the row).
    const again = w.installation(restored.row);
    expect(again.state().state).toBe("off");
  });

  it("clockSkew reaches the node in the report", async () => {
    const { inst } = await paidClient();
    w.wall.offset = -3 * DAY;
    await inst.probeTime(w.providerUrl);
    await inst.sync();
    const record = w.node.installations.get(inst.row.id);
    expect(record?.lastReport?.clockSkew).toBe(true);
    expect(record?.clockSkewAt).not.toBeNull();
  });
});

describe("clock far ahead", () => {
  it("a year ahead: off; the clock fixed + the first license → working again", async () => {
    const { inst } = await paidClient();
    w.wall.offset = 365 * DAY;
    expect(inst.state().state).toBe("off");
    w.advance(MINUTE);
    inst.now(); // time_high written a year ahead
    w.wall.offset = 0; // admin fixes the clock
    w.advance(MINUTE);
    expect(inst.state().state).toBe("off"); // time_high still a year ahead
    expect(await inst.sync()).toEqual({ ok: true });
    expect(inst.state().state).toBe("working");
    expect(inst.row.timeHigh).toBeLessThan(w.t.now + DAY);
  });

  it("restart after the fix, before any license: still off — time_high in the DB", async () => {
    const { inst } = await paidClient();
    w.wall.offset = 365 * DAY;
    inst.now();
    w.wall.offset = 0;
    w.mono.value = 0;
    const restarted = w.installation(inst.row);
    expect(restarted.state().state).toBe("off");
    expect(await restarted.sync()).toEqual({ ok: true });
    expect(restarted.state().state).toBe("working");
  });
});

describe("moved and revoked", () => {
  it("revoked on the node: off at the next sync, with the reason", async () => {
    const { inst, orgId } = await paidClient();
    w.node.revoke(orgId);
    await inst.sync();
    expect(inst.state()).toMatchObject({ reason: "revoked", state: "off" });
    expect(inst.check("read").ok).toBe(false);
  });

  it("same code on a second machine: the first is moved at its next sync; silent, it works to paidUntil", async () => {
    const { code, inst } = await paidClient();
    const second = w.installation();
    expect(await second.activate(code)).toEqual({ ok: true });
    expect(second.state().state).toBe("working");
    expect(inst.state().state).toBe("working"); // has not heard yet
    await inst.sync();
    expect(inst.state()).toMatchObject({ reason: "moved", state: "off" });
  });
});

describe("trial license", () => {
  it("granted by hand: 3 seats, 7 days, limits signed in; off on day 7; after payment the same installation works", async () => {
    const { code, orgId } = w.node.createClient({ seats: 10 });
    w.node.grantTrial(orgId, LIMITS);
    const inst = w.installation();
    expect(await inst.activate(code)).toEqual({ ok: true });
    expect(inst.license).toMatchObject({ limits: LIMITS, perpetual: false, seats: 3, trial: true });
    expect(Date.parse(inst.license?.paidUntil ?? "")).toBe(T0 + 7 * DAY);
    expect(inst.license?.updatesUntil).toBe(inst.license?.paidUntil);
    await runSchedule(inst, T0 + 7 * DAY - 1);
    expect(inst.state().state).toBe("working");
    w.advance(1);
    expect(inst.state()).toMatchObject({ reason: "unpaid", state: "off" });
    w.node.markPaid(orgId, JAN_END);
    await inst.sync();
    expect(inst.license).toMatchObject({ limits: null, perpetual: true, seats: 10, trial: false });
    expect(inst.state().state).toBe("working");
  });

  it("a trial cannot be stretched: limits and seats are under the signature", async () => {
    const { code, orgId } = w.node.createClient({ seats: 10 });
    w.node.grantTrial(orgId, LIMITS);
    const inst = w.installation();
    await inst.activate(code);
    const [h, , s] = (inst.row.license ?? "").split(".");
    const body = Buffer.from(JSON.stringify({ ...inst.license, limits: null, seats: 10 })).toString("base64url");
    expect(inst.accept(`${h}.${body}.${s}`)).toEqual({ error: "bad-signature", ok: false });
  });

  it("the trial expired and nothing paid: activation on a new machine is refused", async () => {
    const { code, orgId } = w.node.createClient({ seats: 10 });
    w.node.grantTrial(orgId, LIMITS);
    w.advance(8 * DAY);
    expect(await w.installation().activate(code)).toEqual({ error: "not-paid", ok: false });
  });
});

describe("silent installation flag", () => {
  it("process clock substituted and node closed: the node marks the installation silent after 3 days", async () => {
    const { inst } = await paidClient();
    w.wall.frozenAt = T0; // libfaketime freeze
    w.mono.frozen = true;
    w.node.closed = true;
    for (let d = 0; d < 4; d += 1) {
      w.advance(DAY);
      await inst.sync();
      w.node.sweep();
    }
    const record = w.node.installations.get(inst.row.id);
    expect(record?.silentFlagAt).toBe(T0 + 4 * DAY);
    expect(inst.state().state).toBe("working"); // the server itself does not notice
    w.node.closed = false;
    await inst.sync();
    expect(w.node.installations.get(inst.row.id)?.silentFlagAt).toBeNull();
  });
});

describe("node through proxies (§18)", () => {
  it("activation and report go through an HTTP CONNECT proxy and through SOCKS5", async () => {
    const nodePort = Number(new URL(w.nodeUrl).port);
    const ports = new Map([[NODE_HOST, nodePort]]);
    const http = httpConnectProxy(ports);
    const socks = socks5Proxy(ports);
    const httpPort = await listen(http.server);
    const socksPort = await listen(socks.server);
    try {
      for (const proxy of [
        { host: "127.0.0.1", port: httpPort, type: "http" as const },
        { host: "127.0.0.1", port: socksPort, type: "socks5h" as const },
      ]) {
        const { code } = w.node.createClient({ paidUntil: DEC_END, seats: 2 });
        const dispatcher = timeDispatcher({ ca: [w.pki.ca], hosts: new Set() }, proxy);
        const inst = new Installation({
          clock: { mono: () => w.mono.value, wall: () => w.t.now },
          keyring: keyringFor(w.keys.list, { devLicense: false, releasedAt: RELEASED_AT }),
          nodeDispatcher: dispatcher,
          nodeUrl: w.nodeUrl,
          releasedAt: RELEASED_AT,
          row: newRow(),
        });
        expect(await inst.activate(code)).toEqual({ ok: true });
        expect(await inst.sync()).toEqual({ ok: true });
        await dispatcher.close();
      }
      expect(http.seen.length).toBe(2);
      expect(socks.seen.length).toBe(2);
      expect(new Set([...http.seen, ...socks.seen])).toEqual(new Set([`${NODE_HOST}:${nodePort}`]));
    } finally {
      await close(http.server);
      await close(socks.server);
    }
  });
});

describe("per-request check cost", () => {
  it("p95 < 1 ms: state + gate + seat list, the license verified once on accept", async () => {
    const { inst } = await paidClient();
    const hash = inst.emailHash("someone@example.com");
    const timings: number[] = [];
    for (let i = 0; i < 50_000; i += 1) {
      const start = performance.now();
      inst.check("chat", hash);
      timings.push(performance.now() - start);
    }
    timings.sort((a, b) => a - b);
    const p95 = timings[Math.floor(timings.length * 0.95)] ?? Number.POSITIVE_INFINITY;
    const p99 = timings[Math.floor(timings.length * 0.99)] ?? Number.POSITIVE_INFINITY;
    // Reference: full signature verification on every request.
    const token = inst.row.license ?? "";
    const ring = keyringFor(w.keys.list, { devLicense: false, releasedAt: RELEASED_AT });
    const verify: number[] = [];
    for (let i = 0; i < 2000; i += 1) {
      const start = performance.now();
      verifyLicense(token, ring);
      verify.push(performance.now() - start);
    }
    verify.sort((a, b) => a - b);
    const verifyP95 = verify[Math.floor(verify.length * 0.95)] ?? 0;
    const us = (ms: number) => Math.round(ms * 10_000) / 10;
    mkdirSync(join(import.meta.dirname, "..", "results"), { recursive: true });
    writeFileSync(
      join(import.meta.dirname, "..", "results", "check-bench.json"),
      `${JSON.stringify({ checkP95us: us(p95), checkP99us: us(p99), node: process.version, verifyP95us: us(verifyP95) }, null, 2)}\n`
    );
    expect(p95).toBeLessThan(1);
  });
});
