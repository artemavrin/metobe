import type { License } from "./token.ts";

// updatesUntil against releasedAt (ARCH §21.3, §21.8): the image check in the entrypoint and the updater filter.

export interface Release {
  version: string;
  /** From the release notes (parseNotes), written by the release CI. */
  releasedAt: string;
  requiresLicense: boolean;
}

/** Entrypoint, before migrations. Without a license the old (pre-license) rule applies: start, show the code screen. */
export const imageMayStart = (releasedAt: string, license: License | null) =>
  !license || Date.parse(releasedAt) <= Date.parse(license.updatesUntil);

/**
 * What the updater may offer and install, newest first (the order fetchReleases returns). A release that needs a
 * license is not offered without an accepted one; a release later than updatesUntil is not offered at all.
 */
export const offeredReleases = (releases: Release[], license: License | null) =>
  releases.filter((r) => {
    if (!license) {
      return !r.requiresLicense;
    }
    return Date.parse(r.releasedAt) <= Date.parse(license.updatesUntil);
  });

/** X on the "updates ended" screen: the last release not later than updatesUntil. */
export const lastAllowed = (releases: Release[], license: License) =>
  offeredReleases(releases, license)[0] ?? null;
