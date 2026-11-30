import {
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
} from "node:crypto";
import type { KeyObject } from "node:crypto";

// License token (ARCH §21.3): JWS compact with alg EdDSA, signed over the bytes of the first two parts.
// Only node:crypto, no JOSE library.

export interface License {
  v: 1;
  scheme: "self_hosted" | "cloud";
  installationId: string;
  organizationId: string;
  status: "active" | "moved" | "revoked";
  perpetual: boolean;
  trial: boolean;
  limits: TrialLimits | null;
  seats: number;
  holders: string[];
  holdersVersion: number;
  paidUntil: string;
  updatesUntil: string;
  issuedAt: string;
  nonce: string;
}

export interface TrialLimits {
  fiveHours: number;
  week: number;
  currency: string;
}

export interface Keyring {
  keys: ReadonlyMap<string, KeyObject>;
  revoked: ReadonlySet<string>;
}

export type VerifyError =
  | "malformed"
  | "bad-header"
  | "unknown-kid"
  | "revoked-kid"
  | "bad-signature"
  | "bad-payload";

export type VerifyResult =
  | { ok: true; kid: string; license: License }
  | { ok: false; error: VerifyError };

const B64URL = /^[A-Za-z0-9_-]+$/u;

const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** Strict base64url: Buffer.from silently skips foreign characters, so the alphabet is checked first. */
const decode = (part: string) => {
  if (!B64URL.test(part)) {
    return null;
  }
  return Buffer.from(part, "base64url");
};

const parseJson = (bytes: Buffer | null): unknown => {
  if (!bytes) {
    return null;
  }
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    return null;
  }
};

export const generateNodeKey = () => generateKeyPairSync("ed25519");

/** Public key as it is stored in node-keys.ts: the raw 32 bytes, base64url (JWK `x`). */
export const rawPublicKey = (key: KeyObject) => {
  const { x } = key.export({ format: "jwk" });
  if (!x) {
    throw new Error("not an Ed25519 key");
  }
  return x;
};

export const publicKeyFromRaw = (x: string) =>
  createPublicKey({ format: "jwk", key: { crv: "Ed25519", kty: "OKP", x } });

export const signLicense = (
  license: License,
  kid: string,
  privateKey: KeyObject
) => {
  const head = encode({ alg: "EdDSA", kid, typ: "metobe-license" });
  const body = encode(license);
  const signature = sign(null, Buffer.from(`${head}.${body}`), privateKey);
  return `${head}.${body}.${signature.toString("base64url")}`;
};

const isString = (value: unknown): value is string =>
  typeof value === "string";
const isInstant = (value: unknown) =>
  isString(value) && !Number.isNaN(Date.parse(value));

/** Shape check after the signature: a signed but malformed payload is still refused. */
const isLicense = (value: unknown): value is License => {
  const l = value as Partial<License> | null;
  return (
    !!l &&
    l.v === 1 &&
    (l.scheme === "self_hosted" || l.scheme === "cloud") &&
    isString(l.installationId) &&
    isString(l.organizationId) &&
    (l.status === "active" || l.status === "moved" || l.status === "revoked") &&
    typeof l.perpetual === "boolean" &&
    typeof l.trial === "boolean" &&
    Number.isInteger(l.seats) &&
    Array.isArray(l.holders) &&
    l.holders.length <= (l.seats ?? 0) &&
    Number.isInteger(l.holdersVersion) &&
    isInstant(l.paidUntil) &&
    isInstant(l.updatesUntil) &&
    isInstant(l.issuedAt) &&
    isString(l.nonce)
  );
};

export const verifyLicense = (token: string, keyring: Keyring): VerifyResult => {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { error: "malformed", ok: false };
  }
  const [head = "", body = "", sig = ""] = parts;
  const header = parseJson(decode(head)) as {
    alg?: unknown;
    typ?: unknown;
    kid?: unknown;
  } | null;
  // alg is fixed: no "none", no HS256 with the public key as a secret.
  if (
    !header ||
    header.alg !== "EdDSA" ||
    header.typ !== "metobe-license" ||
    !isString(header.kid)
  ) {
    return { error: "bad-header", ok: false };
  }
  if (keyring.revoked.has(header.kid)) {
    return { error: "revoked-kid", ok: false };
  }
  const key = keyring.keys.get(header.kid);
  if (!key) {
    return { error: "unknown-kid", ok: false };
  }
  const signature = decode(sig);
  if (!signature || signature.length !== 64) {
    return { error: "bad-signature", ok: false };
  }
  if (!verify(null, Buffer.from(`${head}.${body}`), key, signature)) {
    return { error: "bad-signature", ok: false };
  }
  const license = parseJson(decode(body));
  if (!isLicense(license)) {
    return { error: "bad-payload", ok: false };
  }
  return { kid: header.kid, license, ok: true };
};

/** Request signature of the installation (X-Metobe-Signature): Ed25519 over the raw body. */
export const signBody = (body: string, privateKey: KeyObject) =>
  sign(null, Buffer.from(body), privateKey).toString("base64url");

export const verifyBody = (body: string, signature: string, x: string) => {
  const bytes = decode(signature);
  return (
    !!bytes &&
    bytes.length === 64 &&
    verify(null, Buffer.from(body), publicKeyFromRaw(x), bytes)
  );
};
