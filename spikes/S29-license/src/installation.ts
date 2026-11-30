import { createHash, generateKeyPairSync, randomUUID } from "node:crypto";
import type { KeyObject } from "node:crypto";

import { request } from "undici";
import type { Dispatcher } from "undici";

import { DAY, HOUR, LicenseClock, MINUTE } from "./clock.ts";
import type { ClockSources, ClockStore } from "./clock.ts";
import { probeDate } from "./net-time.ts";
import type { TimePolicy } from "./net-time.ts";
import { gate, licenseState } from "./state.ts";
import type { Action } from "./state.ts";
import { rawPublicKey, signBody, verifyLicense } from "./token.ts";
import type { Keyring, License, VerifyError } from "./token.ts";

// The customer's server, reduced to the license: the `installation` row, accepting licenses, the per-request
// check and node-sync. The row is a plain object so a test can "roll back the DB" by restoring a copy.

export interface InstallationRow extends ClockStore {
  id: string;
  key: KeyObject | null;
  seatSalt: string;
  license: string | null;
  lastContactAt: number | null;
  lastError: string | null;
  chain: string | null;
  reportSeq: number;
}

export const newRow = (): InstallationRow => ({
  chain: null,
  id: randomUUID(),
  key: null,
  lastContactAt: null,
  lastError: null,
  license: null,
  reportSeq: 0,
  seatSalt: randomUUID(),
  timeHigh: null,
  timeNet: null,
  timeNetAt: null,
});

export type AcceptError = VerifyError | "other-installation" | "older";

export interface InstallationDeps {
  row: InstallationRow;
  keyring: Keyring;
  releasedAt: string;
  nodeUrl: string;
  nodeDispatcher: Dispatcher;
  clock: ClockSources;
  timePolicy?: TimePolicy;
  timeDispatcher?: Dispatcher;
}

export const RETRY_AFTER = [15 * MINUTE, HOUR, 4 * HOUR] as const;

export class Installation {
  readonly row: InstallationRow;
  readonly clock: LicenseClock;
  private current: License | null = null;
  private holders = new Set<string>();
  private readonly releasedAt: number;
  failures = 0;

  constructor(private readonly deps: InstallationDeps) {
    this.row = deps.row;
    this.clock = new LicenseClock(deps.row, deps.clock);
    this.releasedAt = Date.parse(deps.releasedAt);
    // On start the stored token is verified again: an edited license in the DB is not trusted.
    if (this.row.license) {
      const result = verifyLicense(this.row.license, deps.keyring);
      if (result.ok && result.license.installationId === this.row.id) {
        this.setCurrent(result.license);
      }
    }
  }

  get license() {
    return this.current;
  }

  private setCurrent(license: License) {
    this.current = license;
    this.holders = new Set(license.holders);
  }

  /** §21.3: known non-revoked kid, own installationId, issuedAt not earlier than the current one. */
  accept(token: string): { ok: true } | { ok: false; error: AcceptError } {
    const result = verifyLicense(token, this.deps.keyring);
    if (!result.ok) {
      return result;
    }
    const { license } = result;
    if (license.installationId !== this.row.id) {
      return { error: "other-installation", ok: false };
    }
    if (this.current && Date.parse(license.issuedAt) < Date.parse(this.current.issuedAt)) {
      return { error: "older", ok: false };
    }
    this.row.license = token;
    this.setCurrent(license);
    this.clock.onLicenseAccepted(Date.parse(license.issuedAt));
    return { ok: true };
  }

  issuedAt() {
    return this.current ? Date.parse(this.current.issuedAt) : null;
  }

  /** License "now", raising time_high on the way. */
  now() {
    return this.clock.tick(this.issuedAt());
  }

  state() {
    // Without the installation key the server is not activated, whatever license sits in the row.
    return licenseState(this.row.key ? this.current : null, this.now(), this.releasedAt);
  }

  /** The per-request check (ctx build): state, gate and the seat list. */
  check(action: Action, emailHash?: string) {
    const verdict = gate(this.state(), action);
    if (!verdict.ok || emailHash === undefined) {
      return verdict;
    }
    return this.holders.has(emailHash)
      ? verdict
      : ({ code: "no-seat", ok: false, status: 403 } as const);
  }

  emailHash(email: string) {
    return createHash("sha256")
      .update(this.row.seatSalt + email.trim().toLowerCase())
      .digest("hex");
  }

  private async post(path: string, body: Record<string, unknown>) {
    const raw = JSON.stringify(body);
    const key = this.row.key;
    if (!key) {
      throw new Error("no installation key");
    }
    const res = await request(`${this.deps.nodeUrl}${path}`, {
      body: raw,
      dispatcher: this.deps.nodeDispatcher,
      headers: { "content-type": "application/json", "x-metobe-signature": signBody(raw, key) },
      headersTimeout: 5000,
      method: "POST",
    });
    const json = (await res.body.json()) as { license?: string; error?: string };
    return { json, status: res.statusCode };
  }

  async activate(code: string) {
    if (!this.row.key) {
      this.row.key = generateKeyPairSync("ed25519").privateKey;
    }
    const publicKey = rawPublicKey(this.row.key);
    const { json, status } = await this.post("/api/node/v1/activate", {
      code,
      holders: [],
      installationId: this.row.id,
      publicKey,
      version: "0.0.0-s29",
    });
    if (status !== 200 || !json.license) {
      return { error: json.error ?? `http-${status}`, ok: false } as const;
    }
    return this.takeAnswer(json.license);
  }

  private takeAnswer(token: string) {
    const accepted = this.accept(token);
    if (accepted.ok) {
      this.row.chain = this.current?.nonce ?? null;
      this.row.lastContactAt = this.now();
      this.row.lastError = null;
      this.failures = 0;
    }
    return accepted;
  }

  /** node-sync: the daily report; the answer is a fresh license. */
  async sync() {
    try {
      this.row.reportSeq += 1;
      const { json, status } = await this.post("/api/node/v1/report", {
        at: new Date(this.now()).toISOString(),
        chain: this.row.chain,
        clockSkew: this.clock.clockSkew(),
        installationId: this.row.id,
        seq: this.row.reportSeq,
        version: "0.0.0-s29",
      });
      if (status !== 200 || !json.license) {
        throw new Error(json.error ?? `http-${status}`);
      }
      const accepted = this.takeAnswer(json.license);
      if (!accepted.ok) {
        throw new Error(accepted.error);
      }
      return { ok: true } as const;
    } catch (error) {
      this.failures += 1;
      this.row.lastError = String(error);
      return { error: String(error), ok: false } as const;
    }
  }

  /** Date from a public provider over HTTPS (net-time.ts); counted only when the probe trusts it. */
  async probeTime(url: string) {
    const { timePolicy, timeDispatcher } = this.deps;
    if (!timePolicy || !timeDispatcher) {
      return null;
    }
    const result = await probeDate(url, timePolicy, timeDispatcher);
    if (result.ok) {
      this.clock.observeNetTime(result.date);
    }
    return result;
  }

  /**
   * When node-sync runs next (§21.4): retries 15 min, 1 h, 4 h; hourly when off or less than a day to paidUntil;
   * otherwise once a day at a random hour.
   */
  nextSyncAt(random: () => number = Math.random) {
    const now = this.now();
    const state = this.state();
    const urgent =
      state.state === "off" ||
      (state.state === "working" && state.paidUntil - now < DAY);
    if (this.failures > 0) {
      const retry = RETRY_AFTER[Math.min(this.failures, RETRY_AFTER.length) - 1] ?? HOUR;
      return now + (urgent ? Math.min(retry, HOUR) : retry);
    }
    if (urgent) {
      return now + HOUR;
    }
    const nextDay = Math.floor(now / DAY) * DAY + DAY;
    return nextDay + Math.floor(random() * 24) * HOUR + Math.floor(random() * 60) * MINUTE;
  }
}
