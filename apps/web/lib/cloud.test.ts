import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));

const { isCloud } = await import("./cloud");

describe("the cloud", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // On-prem leaves SITE_ORIGIN unset (stubEnv with undefined unsets it); compose passes an unset variable as "".
  it.each([
    ["http://site:3000", true],
    [undefined, false],
    ["", false],
    [" ", false],
  ])("SITE_ORIGIN=%j is the cloud: %s", async (origin, expected) => {
    vi.stubEnv("SITE_ORIGIN", origin);
    expect(await isCloud()).toBe(expected);
  });
});
