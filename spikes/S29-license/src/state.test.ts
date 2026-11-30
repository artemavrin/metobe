import { describe, expect, it } from "vitest";

import { effectiveLimit } from "./limits.ts";
import { imageMayStart, lastAllowed, offeredReleases } from "./release.ts";
import type { Release } from "./release.ts";
import { gate, licenseState } from "./state.ts";
import type { Action } from "./state.ts";
import type { License } from "./token.ts";

const PAID_UNTIL = "2026-12-31T21:00:00.000Z";
const paidUntil = Date.parse(PAID_UNTIL);
const RELEASED = Date.parse("2026-11-25T00:00:00Z");

const license = (over: Partial<License> = {}): License => ({
  holders: [],
  holdersVersion: 1,
  installationId: "i",
  issuedAt: "2026-12-01T00:00:00Z",
  limits: null,
  nonce: "n",
  organizationId: "o",
  paidUntil: PAID_UNTIL,
  perpetual: true,
  scheme: "self_hosted",
  seats: 3,
  status: "active",
  trial: false,
  updatesUntil: "2027-11-28T09:00:00Z",
  v: 1,
  ...over,
});

const ACTIONS: Action[] = [
  "license-screen",
  "activation-screen",
  "node-sync",
  "sign-in",
  "read",
  "export",
  "settings",
  "chat",
  "preview",
  "worker-job",
  "telegram",
];
const allowed = (s: ReturnType<typeof licenseState>) => ACTIONS.filter((a) => gate(s, a).ok);

describe("licenseState matrix (§21.8)", () => {
  it("no license → not activated, only the code screen", () => {
    const s = licenseState(null, paidUntil - 1, RELEASED);
    expect(s.state).toBe("not-activated");
    expect(allowed(s)).toEqual(["activation-screen", "node-sync"]);
  });

  it("works until paidUntil, off exactly at paidUntil", () => {
    expect(licenseState(license(), paidUntil - 1, RELEASED).state).toBe("working");
    expect(licenseState(license(), paidUntil, RELEASED)).toEqual({
      paidUntil,
      reason: "unpaid",
      state: "off",
    });
  });

  it("off: no chat, no data, only the license screen and node-sync", () => {
    const s = licenseState(license(), paidUntil, RELEASED);
    expect(allowed(s)).toEqual(["license-screen", "node-sync"]);
    expect(gate(s, "chat")).toEqual({ code: "license-off", ok: false, status: 403 });
    expect(gate(s, "read")).toEqual({ code: "license-off", ok: false, status: 403 });
    expect(gate(s, "export").ok).toBe(false);
  });

  it("moved and revoked are off with their reason, even with paid seats", () => {
    for (const status of ["moved", "revoked"] as const) {
      const s = licenseState(license({ status }), paidUntil - 10 * 86_400_000, RELEASED);
      expect(s).toEqual({ paidUntil, reason: status, state: "off" });
      expect(allowed(s)).toEqual(["license-screen", "node-sync"]);
    }
  });

  it("moved past paidUntil: the reason is moved (order of rows)", () => {
    expect(licenseState(license({ status: "moved" }), paidUntil + 1, RELEASED)).toMatchObject({
      reason: "moved",
    });
  });

  it("image released after updatesUntil: updates ended wins over everything but not-activated", () => {
    const l = license({ status: "revoked", updatesUntil: "2026-11-24T00:00:00Z" });
    expect(licenseState(l, paidUntil + 1, RELEASED).state).toBe("updates-ended");
    expect(allowed(licenseState(l, 0, RELEASED))).toEqual([]);
    expect(licenseState(license({ updatesUntil: "2026-11-25T00:00:00Z" }), 0, RELEASED).state).toBe("working");
  });
});

describe("updatesUntil vs releasedAt (§21.3, §21.8)", () => {
  const releases: Release[] = [
    { releasedAt: "2027-12-05T00:00:00Z", requiresLicense: true, version: "1.4.0" },
    { releasedAt: "2027-11-20T00:00:00Z", requiresLicense: true, version: "1.3.2" },
    { releasedAt: "2027-06-01T00:00:00Z", requiresLicense: true, version: "1.2.0" },
    { releasedAt: "2026-10-01T00:00:00Z", requiresLicense: false, version: "0.12.0" },
  ];

  it("the image does not start after updatesUntil", () => {
    expect(imageMayStart("2027-12-05T00:00:00Z", license())).toBe(false);
    expect(imageMayStart("2027-11-20T00:00:00Z", license())).toBe(true);
    expect(imageMayStart("2027-12-05T00:00:00Z", null)).toBe(true);
  });

  it("the updater does not offer it; X is the last allowed", () => {
    expect(offeredReleases(releases, license()).map((r) => r.version)).toEqual(["1.3.2", "1.2.0", "0.12.0"]);
    expect(lastAllowed(releases, license())?.version).toBe("1.3.2");
  });

  it("without a license the updater offers only releases that do not need one", () => {
    expect(offeredReleases(releases, null).map((r) => r.version)).toEqual(["0.12.0"]);
  });
});

describe("trial limits: the stricter of license and admin (§21.3)", () => {
  const rate = (from: string, to: string) => (from === "USD" && to === "RUB" ? 90 : 1 / 90);
  const lic = { currency: "USD", fiveHours: 1, week: 10 };

  it("admin looser → license limit", () => {
    expect(effectiveLimit(lic, { currency: "RUB", fiveHours: 500, week: 5000 }, "RUB", rate)).toEqual({
      currency: "RUB",
      fiveHours: 90,
      week: 900,
    });
  });

  it("admin stricter → admin limit; mixed per window", () => {
    expect(effectiveLimit(lic, { currency: "RUB", fiveHours: 50, week: 5000 }, "RUB", rate)).toEqual({
      currency: "RUB",
      fiveHours: 50,
      week: 900,
    });
  });

  it("no admin limit or an unlimited window → license limit; paid license → admin only", () => {
    expect(effectiveLimit(lic, null, "USD", rate)).toEqual({ currency: "USD", fiveHours: 1, week: 10 });
    expect(effectiveLimit(lic, { currency: "USD", fiveHours: null, week: 5 }, "USD", rate)).toEqual({
      currency: "USD",
      fiveHours: 1,
      week: 5,
    });
    expect(effectiveLimit(null, { currency: "USD", fiveHours: null, week: 5 }, "USD", rate)).toEqual({
      currency: "USD",
      fiveHours: null,
      week: 5,
    });
  });
});
