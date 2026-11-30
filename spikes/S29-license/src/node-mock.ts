import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { createServer } from "node:https";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";

import { DAY } from "./clock.ts";
import { signLicense, verifyBody } from "./token.ts";
import type { License, TrialLimits } from "./token.ts";

// Node mock: the cloud's /api/node/v1/{activate,report} and the superuser's buttons, in memory.
// Covers what S29 needs: issue and extend the license, trial, moved/revoked, silent flag. Seat changes — S30,
// copies and the 30-day move rule — S32.

interface Org {
  id: string;
  codeHash: string;
  paid: boolean;
  paidUntil: string;
  updatesUntil: string;
  seats: number;
  holders: string[];
  holdersVersion: number;
  trial: { until: string; seats: number; limits: TrialLimits } | null;
}

interface Inst {
  id: string;
  orgId: string;
  publicKey: string;
  status: License["status"];
  lastSeenAt: number;
  lastReport: Record<string, unknown> | null;
  chain: string[];
  copyFlagAt: number | null;
  silentFlagAt: number | null;
  clockSkewAt: number | null;
}

export const TRIAL_DAYS = 7;
export const TRIAL_SEATS = 3;
export const SILENT_AFTER = 3 * DAY;

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const iso = (t: number) => new Date(t).toISOString();

export class NodeMock {
  orgs = new Map<string, Org>();
  installations = new Map<string, Inst>();
  private sockets = new Set<Socket>();
  private isClosed = false;

  /** Firewall on the client's side: every connection is dropped, kept-alive ones included. */
  get closed() {
    return this.isClosed;
  }

  set closed(value: boolean) {
    this.isClosed = value;
    if (value) {
      for (const socket of this.sockets) {
        socket.destroy();
      }
    }
  }
  requests = 0;

  constructor(
    public now: () => number,
    public signing: { kid: string; key: KeyObject }
  ) {}

  // --- superuser -------------------------------------------------------------------------------------------

  createClient(opts: { seats: number; paidUntil?: string; updatesUntil?: string }) {
    const id = randomUUID();
    const code = randomBytes(16).toString("base64url");
    this.orgs.set(id, {
      codeHash: hash(code),
      holders: [],
      holdersVersion: 1,
      id,
      paid: opts.paidUntil !== undefined,
      paidUntil: opts.paidUntil ?? iso(this.now()),
      seats: opts.seats,
      trial: null,
      updatesUntil: opts.updatesUntil ?? iso(this.now() + 365 * DAY),
    });
    return { code, orgId: id };
  }

  grantTrial(orgId: string, limits: TrialLimits) {
    const org = this.org(orgId);
    org.trial = { limits, seats: TRIAL_SEATS, until: iso(this.now() + TRIAL_DAYS * DAY) };
  }

  /** "Оплачен" on an invoice: paid until the end of the given month (computed by the cloud billing, S24). */
  markPaid(orgId: string, paidUntil: string) {
    const org = this.org(orgId);
    org.paid = true;
    org.paidUntil = paidUntil;
  }

  revoke(orgId: string) {
    for (const inst of this.installations.values()) {
      if (inst.orgId === orgId && inst.status === "active") {
        inst.status = "revoked";
      }
    }
  }

  /** Silent flag: no report for more than 3 days of node time. Runs as a node job. */
  sweep() {
    const now = this.now();
    for (const inst of this.installations.values()) {
      if (inst.silentFlagAt === null && now - inst.lastSeenAt > SILENT_AFTER) {
        inst.silentFlagAt = now;
      }
    }
  }

  issue(inst: Inst): License {
    const org = this.org(inst.orgId);
    const trial = !org.paid && org.trial !== null;
    const seats = trial ? (org.trial?.seats ?? 0) : org.seats;
    const paidUntil = trial ? (org.trial?.until ?? org.paidUntil) : org.paidUntil;
    return {
      holders: org.holders.slice(0, seats),
      holdersVersion: org.holdersVersion,
      installationId: inst.id,
      issuedAt: iso(this.now()),
      limits: trial ? (org.trial?.limits ?? null) : null,
      nonce: randomBytes(12).toString("base64url"),
      organizationId: org.id,
      paidUntil,
      perpetual: org.paid,
      scheme: "self_hosted",
      seats,
      status: inst.status,
      trial,
      // §21.3: a trial's updatesUntil = its paidUntil (assumption).
      updatesUntil: trial ? paidUntil : org.updatesUntil,
      v: 1,
    };
  }

  // --- HTTP ------------------------------------------------------------------------------------------------

  private org(id: string) {
    const org = this.orgs.get(id);
    if (!org) {
      throw new Error(`no org ${id}`);
    }
    return org;
  }

  private respond(inst: Inst) {
    const license = this.issue(inst);
    inst.chain = [inst.chain.at(-1) ?? "", license.nonce];
    return { license: signLicense(license, this.signing.kid, this.signing.key) };
  }

  private activate(body: Record<string, unknown>, signature: string, raw: string) {
    const { code, installationId, publicKey } = body as Record<string, string>;
    if (!code || !installationId || !publicKey || !verifyBody(raw, signature, publicKey)) {
      return [400, { error: "bad-request" }] as const;
    }
    const org = [...this.orgs.values()].find((o) => o.codeHash === hash(code));
    if (!org) {
      return [403, { error: "bad-code" }] as const;
    }
    const trialActive = org.trial !== null && Date.parse(org.trial.until) > this.now();
    if (!org.paid && !trialActive) {
      return [402, { error: "not-paid" }] as const;
    }
    const existing = this.installations.get(installationId);
    if (existing && existing.publicKey === publicKey) {
      return [200, this.respond(existing)] as const; // lost answer, same installation
    }
    for (const other of this.installations.values()) {
      if (other.orgId === org.id && other.status === "active") {
        other.status = "moved"; // the move confirmation and the 30-day rule — S32
      }
    }
    const inst: Inst = {
      chain: [],
      clockSkewAt: null,
      copyFlagAt: null,
      id: installationId,
      lastReport: null,
      lastSeenAt: this.now(),
      orgId: org.id,
      publicKey,
      silentFlagAt: null,
      status: "active",
    };
    this.installations.set(inst.id, inst);
    return [200, this.respond(inst)] as const;
  }

  private report(body: Record<string, unknown>, signature: string, raw: string) {
    const inst = this.installations.get(String(body.installationId));
    if (!inst || !verifyBody(raw, signature, inst.publicKey)) {
      return [403, { error: "bad-signature" }] as const;
    }
    if (inst.chain.length && !inst.chain.includes(String(body.chain))) {
      inst.copyFlagAt ??= this.now();
    }
    if (body.clockSkew === true) {
      inst.clockSkewAt ??= this.now();
    }
    inst.lastSeenAt = this.now();
    inst.silentFlagAt = null;
    inst.lastReport = body;
    return [200, this.respond(inst)] as const;
  }

  private handle = (req: IncomingMessage, res: ServerResponse) => {
    this.requests += 1;
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (c: string) => {
      raw += c;
    });
    req.on("end", () => {
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        // falls to 400 below
      }
      const signature = String(req.headers["x-metobe-signature"] ?? "");
      let result: readonly [number, unknown] = [404, { error: "not-found" }];
      if (req.method === "POST" && req.url === "/api/node/v1/activate") {
        result = this.activate(body, signature, raw);
      } else if (req.method === "POST" && req.url === "/api/node/v1/report") {
        result = this.report(body, signature, raw);
      }
      res.writeHead(result[0], { "content-type": "application/json" });
      res.end(JSON.stringify(result[1]));
    });
  };

  server(tls: { key: string; cert: string }) {
    const server = createServer({ cert: tls.cert, key: tls.key }, this.handle);
    server.on("connection", (socket: Socket) => {
      if (this.isClosed) {
        socket.destroy();
        return;
      }
      this.sockets.add(socket);
      socket.on("close", () => this.sockets.delete(socket));
    });
    return server;
  }
}
