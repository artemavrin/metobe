import type { TrialLimits } from "./token.ts";

// Trial limits (ARCH §21.3): the stricter of the license limit and the person's admin limit, per window.
// Same units as admin limits (§20.8): money per person per 5 hours and per week.

export interface AdminLimit {
  fiveHours: number | null;
  week: number | null;
  currency: string;
}

/** Converts `amount` from one currency to another at the day's rate (§20.8). */
export type Rate = (from: string, to: string) => number;

const stricter = (a: number | null, b: number | null) => {
  if (a === null) {
    return b;
  }
  if (b === null) {
    return a;
  }
  return Math.min(a, b);
};

/** Result in the admin's (organization's) currency. No admin limit = only the license limit. */
export const effectiveLimit = (
  license: TrialLimits | null,
  admin: AdminLimit | null,
  currency: string,
  rate: Rate
) => {
  const own = (v: number | null, from: string) =>
    v === null ? null : from === currency ? v : v * rate(from, currency);
  const lic = license
    ? { fiveHours: own(license.fiveHours, license.currency), week: own(license.week, license.currency) }
    : { fiveHours: null, week: null };
  const adm = admin
    ? { fiveHours: own(admin.fiveHours, admin.currency), week: own(admin.week, admin.currency) }
    : { fiveHours: null, week: null };
  return {
    currency,
    fiveHours: stricter(lic.fiveHours, adm.fiveHours),
    week: stricter(lic.week, adm.week),
  };
};
