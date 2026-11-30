import { readFileSync } from "node:fs";

import { publicKeyFromRaw } from "./token.ts";
import type { Keyring } from "./token.ts";

// node-keys.ts and the build flags file (ARCH §21.3). The flags file is written by `docker build`
// (ARG METOBE_DEV_LICENSE, release date) — not an env var, so compose.yml cannot change it.

export interface NodeKey {
  kid: string;
  /** Raw Ed25519 public key, base64url. */
  x: string;
}

export interface NodeKeyList {
  /** Current and next key, for rotation. */
  keys: NodeKey[];
  revoked: string[];
  /** Test key of the node mock: accepted only with the dev flag. */
  devKeys: NodeKey[];
}

export interface BuildFlags {
  devLicense: boolean;
  releasedAt: string;
}

/** Missing or unreadable flags file = production image without a release date: refuse to start. */
export const readBuildFlags = (path: string): BuildFlags => {
  const raw = JSON.parse(readFileSync(path, "utf8")) as Partial<BuildFlags>;
  if (typeof raw.releasedAt !== "string" || Number.isNaN(Date.parse(raw.releasedAt))) {
    throw new Error("build flags: releasedAt missing");
  }
  // Only the literal `true` turns it on; "1", "yes" from a hand-edited file do not.
  return { devLicense: raw.devLicense === true, releasedAt: raw.releasedAt };
};

export const keyringFor = (list: NodeKeyList, flags: BuildFlags): Keyring => {
  const keys = new Map(list.keys.map((k) => [k.kid, publicKeyFromRaw(k.x)]));
  if (flags.devLicense) {
    for (const k of list.devKeys) {
      keys.set(k.kid, publicKeyFromRaw(k.x));
    }
  }
  return { keys, revoked: new Set(list.revoked) };
};

export const BUILT_IN_NODE_URL = "https://node.metobe.example";

/** METOBE_NODE_URL is read only in a dev-flag image; otherwise the built-in address wins silently. */
export const nodeUrl = (
  env: Record<string, string | undefined>,
  flags: BuildFlags,
  builtIn = BUILT_IN_NODE_URL
) => (flags.devLicense && env.METOBE_NODE_URL ? env.METOBE_NODE_URL : builtIn);
