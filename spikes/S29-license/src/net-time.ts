import type { LookupFunction } from "node:net";

import { SocksClient } from "socks";
import { Agent, ProxyAgent, buildConnector, request } from "undici";
import type { Dispatcher } from "undici";

// Time from the network (ARCH §21.3): the Date header of an HTTPS answer from a public model provider.
// A dedicated HEAD probe, not the chat's own fetch: the probe pins its trust to the roots baked into Node and
// to an allowlist of provider hosts, so env vars in compose.yml (NODE_EXTRA_CA_CERTS,
// NODE_TLS_REJECT_UNAUTHORIZED) and the admin's own openai-compatible server cannot feed it a date.

export interface TimePolicy {
  /** Provider hosts baked into the image. An address check alone is not enough (README). */
  hosts: ReadonlySet<string>;
  /** Trusted roots. Production: tls.rootCertificates — Node's bundled store, without NODE_EXTRA_CA_CERTS. */
  ca: readonly string[];
  /** Tests only: resolve the provider name to the mock. */
  lookup?: LookupFunction;
}

export type ProxyConfig =
  | { type: "http"; host: string; port: number }
  | { type: "socks5h"; host: string; port: number };

export type DateResult =
  | { ok: true; date: number; host: string }
  | {
      ok: false;
      reason: "not-https" | "host-not-allowed" | "tls" | "no-date" | "network";
      detail?: string;
    };

const TLS_CODES = new Set([
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

const tlsOptions = (policy: TimePolicy) => ({
  ca: [...policy.ca],
  // Explicit: overrides NODE_TLS_REJECT_UNAUTHORIZED=0 from the environment.
  rejectUnauthorized: true,
});

const socksConnector = (
  policy: TimePolicy,
  proxy: ProxyConfig
): buildConnector.connector => {
  const tls = buildConnector(tlsOptions(policy));
  return async (opts, cb) => {
    try {
      const { socket } = await SocksClient.createConnection({
        command: "connect",
        destination: { host: opts.hostname, port: Number(opts.port) || 443 },
        proxy: { host: proxy.host, port: proxy.port, type: 5 },
      });
      // SNI and the certificate check stay by name.
      tls({ ...opts, httpSocket: socket }, cb);
    } catch (error) {
      cb(error as Error, null);
    }
  };
};

/** Direct, through an HTTP CONNECT proxy or SOCKS5 (§18) — the target TLS is ours in every case. */
export const timeDispatcher = (
  policy: TimePolicy,
  proxy?: ProxyConfig
): Dispatcher => {
  if (proxy?.type === "http") {
    return new ProxyAgent({
      requestTls: tlsOptions(policy),
      uri: `http://${proxy.host}:${proxy.port}`,
    });
  }
  if (proxy?.type === "socks5h") {
    return new Agent({ connect: socksConnector(policy, proxy) });
  }
  return new Agent({
    connect: buildConnector({
      ...tlsOptions(policy),
      ...(policy.lookup ? { lookup: policy.lookup } : {}),
    }),
  });
};

const errorCode = (error: unknown): string | undefined => {
  let e = error as { code?: unknown; cause?: unknown } | null;
  for (let i = 0; e && i < 5; i += 1) {
    if (typeof e.code === "string" && TLS_CODES.has(e.code)) {
      return e.code;
    }
    e = e.cause as typeof e;
  }
  return undefined;
};

export const probeDate = async (
  url: string,
  policy: TimePolicy,
  dispatcher: Dispatcher
): Promise<DateResult> => {
  const target = new URL(url);
  if (target.protocol !== "https:") {
    return { ok: false, reason: "not-https" };
  }
  if (!policy.hosts.has(target.hostname)) {
    return { ok: false, reason: "host-not-allowed" };
  }
  try {
    const res = await request(target, {
      dispatcher,
      headersTimeout: 5000,
      method: "HEAD",
    });
    await res.body.dump();
    const header = res.headers.date;
    const date = typeof header === "string" ? Date.parse(header) : Number.NaN;
    if (Number.isNaN(date)) {
      return { ok: false, reason: "no-date" };
    }
    return { date, host: target.hostname, ok: true };
  } catch (error) {
    const code = errorCode(error);
    return code
      ? { detail: code, ok: false, reason: "tls" }
      : { detail: String(error), ok: false, reason: "network" };
  }
};
