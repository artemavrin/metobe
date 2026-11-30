import { describe, expect, it } from "vitest";

import { DAY, HOUR, LicenseClock, MINUTE } from "./clock.ts";
import type { ClockStore } from "./clock.ts";

const T = Date.parse("2026-12-10T12:00:00Z");

const setup = (store: Partial<ClockStore> = {}) => {
  const c = { mono: 0, wall: T };
  const row: ClockStore = { timeHigh: null, timeNet: null, timeNetAt: null, ...store };
  const clock = new LicenseClock(row, { mono: () => c.mono, wall: () => c.wall });
  const step = (ms: number) => {
    c.mono += ms;
    c.wall += ms;
  };
  return { c, clock, row, step };
};

describe("license now (§21.3)", () => {
  it("never earlier than issuedAt", () => {
    const { c, clock } = setup();
    c.wall = T - 30 * DAY;
    expect(clock.now(T)).toBe(T);
  });

  it("clock set back does not move now back: time_high holds", () => {
    const { c, clock, row, step } = setup();
    clock.tick(null);
    step(5 * DAY);
    clock.tick(null);
    expect(row.timeHigh).toBe(T + 5 * DAY);
    c.wall = T - 100 * DAY;
    expect(clock.now(null)).toBe(T + 5 * DAY);
  });

  it("time_high survives a restart (new process, same row)", () => {
    const { c, clock, row, step } = setup();
    clock.tick(null);
    step(3 * DAY);
    clock.tick(null);
    c.wall = T;
    const restarted = new LicenseClock(row, { mono: () => 0, wall: () => c.wall });
    expect(restarted.now(null)).toBe(T + 3 * DAY);
  });

  it("time_high is written at most once a minute", () => {
    const { clock, step } = setup();
    for (let i = 0; i < 600; i += 1) {
      clock.tick(null);
      step(1000);
    }
    // 600 checks over 10 minutes.
    expect(clock.writes).toBeLessThanOrEqual(11);
    expect(clock.writes).toBeGreaterThanOrEqual(9);
  });

  it("wall clock frozen, monotonic running: now runs (in-process floor)", () => {
    const { c, clock } = setup();
    clock.tick(T);
    c.mono += 30 * DAY; // libfaketime with FAKETIME_DONT_FAKE_MONOTONIC=1
    expect(clock.now(T)).toBe(T + 30 * DAY);
  });

  it("without net time, wall and monotonic both frozen: now freezes (the honest limit)", () => {
    const { clock } = setup();
    clock.tick(T); // libfaketime by default fakes CLOCK_MONOTONIC too
    expect(clock.now(T)).toBe(T);
  });

  it("net time plus monotonic elapsed moves now while the wall clock is frozen", () => {
    const { c, clock } = setup();
    clock.observeNetTime(T);
    c.mono += 10 * DAY;
    expect(clock.now(null)).toBe(T + 10 * DAY);
    expect(clock.clockSkew()).toBe(true);
  });

  it("after a restart only the stored time_net counts (no monotonic reference)", () => {
    const { c, clock, row } = setup();
    clock.observeNetTime(T + 2 * DAY);
    c.mono += DAY;
    const restarted = new LicenseClock(row, { mono: () => 0, wall: () => T });
    expect(restarted.now(null)).toBe(T + 2 * DAY);
  });

  it("tick persists the net-based now into time_high, so a restart keeps the progress", () => {
    const { c, clock, row } = setup();
    clock.observeNetTime(T);
    c.mono += 10 * DAY;
    clock.tick(null);
    expect(row.timeHigh).toBe(T + 10 * DAY);
  });

  it("an older Date never steps net time back", () => {
    const { clock, row } = setup();
    clock.observeNetTime(T + HOUR);
    clock.observeNetTime(T);
    expect(row.timeNet).toBe(T + HOUR);
  });

  it("clockSkew only when behind by more than a day", () => {
    const { c, clock } = setup();
    clock.observeNetTime(T);
    c.wall = T - DAY + MINUTE;
    expect(clock.clockSkew()).toBe(false);
    c.wall = T - DAY - MINUTE;
    expect(clock.clockSkew()).toBe(true);
    c.wall = T + 2 * DAY;
    expect(clock.clockSkew()).toBe(false);
    expect(clock.clockAhead()).toBe(true);
  });

  it("clock a year ahead: time_high goes there; the first license brings it back", () => {
    const { c, clock, row } = setup();
    c.wall = T + 365 * DAY;
    clock.tick(T - DAY);
    expect(row.timeHigh).toBe(T + 365 * DAY);
    c.wall = T; // admin fixed the clock
    expect(clock.now(T - DAY)).toBe(T + 365 * DAY);
    clock.onLicenseAccepted(T);
    expect(row.timeHigh).toBe(T);
    expect(clock.now(T)).toBe(T);
  });

  it("time_high within a day of issuedAt stays (normal offline drift)", () => {
    const { clock, row } = setup({ timeHigh: T + 20 * HOUR });
    clock.onLicenseAccepted(T);
    expect(row.timeHigh).toBe(T + 20 * HOUR);
  });

  it("the clock still ahead after the reset pulls time_high up again within a minute", () => {
    const { c, clock, row } = setup();
    c.wall = T + 365 * DAY;
    clock.onLicenseAccepted(T);
    expect(row.timeHigh).toBe(T);
    c.mono += MINUTE;
    clock.tick(T);
    expect(row.timeHigh).toBe(T + 365 * DAY);
  });
});

describe("in-process floor (addition to §21.3)", () => {
  it("clock set back while the process runs: now keeps running on the monotonic clock", () => {
    const { c, clock, step } = setup();
    clock.tick(T);
    step(2 * DAY);
    clock.tick(T);
    c.wall = T - 60 * DAY; // set back, process keeps running
    step(10 * DAY);
    c.wall -= 10 * DAY;
    expect(clock.now(T)).toBe(T + 12 * DAY);
  });

  it("clock set back and the process restarted: now stands at time_high until the clock catches up (limit)", () => {
    const { c, clock, row, step } = setup();
    clock.tick(T);
    step(2 * DAY);
    clock.tick(T);
    c.wall = T - 60 * DAY;
    const restarted = new LicenseClock(row, { mono: () => 0, wall: () => c.wall });
    expect(restarted.now(T)).toBe(T + 2 * DAY);
    c.wall += 30 * DAY; // a month of real time passes
    expect(restarted.now(T)).toBe(T + 2 * DAY); // still frozen: 30 days of work gained
  });
});
