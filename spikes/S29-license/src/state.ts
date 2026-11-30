import type { License } from "./token.ts";

// licenseState — the matrix of ARCH §21.8 as a pure function, signature as in §21.8.
// Order where several rows match: not activated → updates ended → off (moved or revoked, then unpaid) → working.
// No accepted license or an unreadable installation key: the caller passes license = null.

export type LicenseState =
  | { state: "not-activated" }
  | { state: "updates-ended"; updatesUntil: number }
  | { state: "off"; reason: "moved" | "revoked" | "unpaid"; paidUntil: number }
  | { state: "working"; paidUntil: number };

export const licenseState = (
  license: License | null,
  now: number,
  releasedAt: number
): LicenseState => {
  if (!license) {
    return { state: "not-activated" };
  }
  const updatesUntil = Date.parse(license.updatesUntil);
  if (releasedAt > updatesUntil) {
    return { state: "updates-ended", updatesUntil };
  }
  const paidUntil = Date.parse(license.paidUntil);
  if (license.status !== "active") {
    return { paidUntil, reason: license.status, state: "off" };
  }
  // paidUntil is an instant — 00:00 on the 1st in the org's zone, the first moment of the unpaid month.
  if (now >= paidUntil) {
    return { paidUntil, reason: "unpaid", state: "off" };
  }
  return { paidUntil, state: "working" };
};

/** What a request is: the gates of §21.8 ("what works"). */
export type Action =
  | "license-screen"
  | "activation-screen"
  | "node-sync"
  | "sign-in"
  | "read"
  | "export"
  | "settings"
  | "chat"
  | "preview"
  | "worker-job"
  | "telegram";

export type GateResult =
  | { ok: true }
  | {
      ok: false;
      status: 403;
      code: "license-off" | "license-not-activated" | "license-updates-ended";
    };

const deny = (code: Extract<GateResult, { ok: false }>["code"]): GateResult => ({
  code,
  ok: false,
  status: 403,
});

export const gate = (state: LicenseState, action: Action): GateResult => {
  switch (state.state) {
    case "working":
      return { ok: true };
    case "off":
      // Any reason: only the license screen (with the code input for "activate again") and the node sync.
      return action === "license-screen" || action === "node-sync"
        ? { ok: true }
        : deny("license-off");
    case "not-activated":
      return action === "activation-screen" || action === "node-sync"
        ? { ok: true }
        : deny("license-not-activated");
    case "updates-ended":
      // The entrypoint refuses to start before migrations; nothing is served.
      return deny("license-updates-ended");
  }
};
