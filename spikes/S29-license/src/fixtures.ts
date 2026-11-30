import { Agent, buildConnector } from "undici";

import { keyringFor } from "./keys.ts";
import type { BuildFlags, NodeKeyList } from "./keys.ts";
import { Installation, newRow } from "./installation.ts";
import type { InstallationRow } from "./installation.ts";
import { NODE_HOST, PROVIDER, close, listen, makePki, providerMock, testLookup } from "./mocks.ts";
import type { Pki } from "./mocks.ts";
import { NodeMock } from "./node-mock.ts";
import { generateNodeKey, rawPublicKey } from "./token.ts";
import type { TimePolicy } from "./net-time.ts";
import { timeDispatcher } from "./net-time.ts";

// One world for the end-to-end tests: virtual "true" time, the node mock and a provider mock over HTTPS with the
// test CA, and a server whose wall and monotonic clocks can be bent independently of the true time.

export const T0 = Date.parse("2026-12-01T09:00:00Z");
export const RELEASED_AT = "2026-11-25T00:00:00Z";

export const makeKeys = () => {
  const prod = generateNodeKey();
  const next = generateNodeKey();
  const old = generateNodeKey();
  const dev = generateNodeKey();
  const list: NodeKeyList = {
    devKeys: [{ kid: "dev-1", x: rawPublicKey(dev.publicKey) }],
    keys: [
      { kid: "node-2", x: rawPublicKey(prod.publicKey) },
      { kid: "node-3", x: rawPublicKey(next.publicKey) },
      { kid: "node-1", x: rawPublicKey(old.publicKey) },
    ],
    revoked: ["node-1"],
  };
  return { dev, list, next, old, prod };
};

export interface World {
  pki: Pki;
  keys: ReturnType<typeof makeKeys>;
  node: NodeMock;
  nodeUrl: string;
  providerUrl: string;
  /** True time: the node and the provider live on it. */
  t: { now: number };
  /** Server clocks: by default follow the true time. */
  wall: { offset: number; frozenAt: number | null };
  mono: { frozen: boolean; value: number; last: number };
  policy: TimePolicy;
  nodeDispatcher: Agent;
  installation: (row?: InstallationRow, flags?: Partial<BuildFlags>) => Installation;
  advance: (ms: number) => void;
  stop: () => Promise<void>;
}

export const makeWorld = async (): Promise<World> => {
  const pki = makePki();
  const keys = makeKeys();
  const t = { now: T0 };
  const node = new NodeMock(() => t.now, { key: keys.prod.privateKey, kid: "node-2" });
  const nodeServer = node.server({ cert: pki.cert, key: pki.key });
  const nodePort = await listen(nodeServer);
  const provider = providerMock({ cert: pki.cert, key: pki.key }, () => t.now);
  const providerPort = await listen(provider);
  const wall = { frozenAt: null as number | null, offset: 0 };
  const mono = { frozen: false, last: T0, value: 0 };
  const policy: TimePolicy = { ca: [pki.ca], hosts: new Set([PROVIDER]), lookup: testLookup };
  const nodeDispatcher = new Agent({
    connect: buildConnector({ ca: [pki.ca], lookup: testLookup, rejectUnauthorized: true }),
  });
  const timeAgent = timeDispatcher(policy);
  const world: World = {
    advance: (ms) => {
      t.now += ms;
      if (!mono.frozen) {
        mono.value += ms;
      }
    },
    installation: (row = newRow(), flags = {}) => {
      const f: BuildFlags = { devLicense: false, releasedAt: RELEASED_AT, ...flags };
      return new Installation({
        clock: {
          mono: () => mono.value,
          wall: () => wall.frozenAt ?? t.now + wall.offset,
        },
        keyring: keyringFor(keys.list, f),
        nodeDispatcher,
        nodeUrl: `https://${NODE_HOST}:${nodePort}`,
        releasedAt: f.releasedAt,
        row,
        timeDispatcher: timeAgent,
        timePolicy: policy,
      });
    },
    keys,
    mono,
    node,
    nodeDispatcher,
    nodeUrl: `https://${NODE_HOST}:${nodePort}`,
    pki,
    policy,
    providerUrl: `https://${PROVIDER}:${providerPort}/v1/models`,
    stop: async () => {
      await nodeDispatcher.close();
      await timeAgent.close();
      await close(nodeServer);
      await close(provider);
    },
    t,
    wall,
  };
  return world;
};

/** End of a month in UTC+3 (the cloud billing computes it in the org's zone, S24). */
export const monthEnd = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 1) - 3 * 3_600_000).toISOString();
