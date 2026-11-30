import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import type { Server as HttpsServer } from "node:https";
import { connect, createServer as createNetServer } from "node:net";
import type { AddressInfo, LookupFunction, Server as NetServer, Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Test infrastructure: a throwaway PKI (openssl CLI — node:crypto cannot issue X.509), the provider mock that
// answers with a chosen Date, an HTTP CONNECT proxy and a SOCKS5 proxy. Names resolve through `hosts`.

export const PROVIDER = "api.provider.test";
export const NODE_HOST = "node.metobe.test";
export const LOCAL_LLM = "llm.local.test";

export interface Pki {
  dir: string;
  ca: string;
  key: string;
  cert: string;
  rogueKey: string;
  rogueCert: string;
}

const openssl = (args: string[], cwd: string) =>
  execFileSync("openssl", args, { cwd, stdio: "pipe" });

const EC = ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes"];

export const makePki = (): Pki => {
  const dir = mkdtempSync(join(tmpdir(), "s29-pki-"));
  openssl(
    ["req", "-x509", ...EC, "-keyout", "ca.key", "-out", "ca.pem", "-days", "2",
      "-subj", "/CN=S29 Test CA",
      "-addext", "basicConstraints=critical,CA:TRUE",
      "-addext", "keyUsage=critical,keyCertSign,cRLSign"],
    dir
  );
  openssl(
    ["req", ...EC, "-keyout", "leaf.key", "-out", "leaf.csr", "-subj", `/CN=${PROVIDER}`,
      "-addext", `subjectAltName=DNS:${PROVIDER},DNS:${NODE_HOST},DNS:${LOCAL_LLM}`],
    dir
  );
  openssl(
    ["x509", "-req", "-in", "leaf.csr", "-CA", "ca.pem", "-CAkey", "ca.key", "-CAcreateserial",
      "-out", "leaf.pem", "-days", "2", "-copy_extensions", "copy"],
    dir
  );
  // Same name, not from the CA: a TLS interceptor or a hand-made certificate.
  openssl(
    ["req", "-x509", ...EC, "-keyout", "rogue.key", "-out", "rogue.pem", "-days", "2",
      "-subj", `/CN=${PROVIDER}`, "-addext", `subjectAltName=DNS:${PROVIDER}`],
    dir
  );
  const read = (f: string) => readFileSync(join(dir, f), "utf8");
  return {
    ca: read("ca.pem"),
    cert: read("leaf.pem"),
    dir,
    key: read("leaf.key"),
    rogueCert: read("rogue.pem"),
    rogueKey: read("rogue.key"),
  };
};

/** Every test name goes to 127.0.0.1 — the mocks listen there. */
export const testLookup: LookupFunction = (hostname, options, callback) => {
  const cb = callback as unknown as (
    err: Error | null,
    address: string | { address: string; family: number }[],
    family?: number
  ) => void;
  if ((options as { all?: boolean }).all) {
    cb(null, [{ address: "127.0.0.1", family: 4 }]);
  } else {
    cb(null, "127.0.0.1", 4);
  }
};

export const listen = async <T extends NetServer | HttpsServer>(server: T) => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
};

export const close = (server: NetServer | HttpsServer) =>
  new Promise<void>((resolve) => {
    (server as { closeAllConnections?: () => void }).closeAllConnections?.();
    server.close(() => resolve());
  });

/** A model provider that answers any request with 401 and `Date` from its own clock (the "real" time). */
export const providerMock = (
  tls: { key: string; cert: string },
  now: () => number
) => {
  const server = createHttpsServer({ cert: tls.cert, key: tls.key }, (_req, res) => {
    res.setHeader("Date", new Date(now()).toUTCString());
    res.writeHead(401, { "content-type": "application/json" });
    res.end('{"error":"unauthorized"}');
  });
  return server;
};

/** The admin's local model over plain HTTP (ollama, openai-compatible in the LAN). */
export const localHttpMock = (now: () => number) =>
  createHttpServer((_req, res) => {
    res.setHeader("Date", new Date(now()).toUTCString());
    res.end("{}");
  });

/** Ports by test name: the proxies resolve names themselves (socks5h, CONNECT host:port). */
export type PortMap = Map<string, number>;

const pipeTo = (client: Socket, host: string, port: number, ports: PortMap, onOpen: () => void) => {
  const target = connect(ports.get(host) ?? port, ports.has(host) ? "127.0.0.1" : host, onOpen);
  target.on("error", () => client.destroy());
  client.on("error", () => target.destroy());
  return target;
};

export const httpConnectProxy = (ports: PortMap) => {
  const seen: string[] = [];
  const server = createHttpServer((_req, res) => {
    res.writeHead(405).end();
  });
  server.on("connect", (req, client: Socket, head: Buffer) => {
    const [host = "", port = "443"] = (req.url ?? "").split(":");
    seen.push(`${host}:${port}`);
    const target = pipeTo(client, host, Number(port), ports, () => {
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      target.write(head);
      target.pipe(client);
      client.pipe(target);
    });
  });
  return { seen, server };
};

/** Minimal SOCKS5 without auth: CONNECT by domain name (socks5h) or IPv4. */
export const socks5Proxy = (ports: PortMap) => {
  const seen: string[] = [];
  const server = createNetServer((client) => {
    let buf = Buffer.alloc(0);
    let stage: "greeting" | "request" | "done" = "greeting";
    const onData = (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      if (stage === "greeting") {
        if (buf.length < 2 || buf.length < 2 + (buf[1] ?? 0)) {
          return;
        }
        buf = buf.subarray(2 + (buf[1] ?? 0));
        client.write(Buffer.from([5, 0]));
        stage = "request";
      }
      if (stage === "request") {
        if (buf.length < 5) {
          return;
        }
        const atyp = buf[3];
        let host: string;
        let end: number;
        if (atyp === 3) {
          const len = buf[4] ?? 0;
          end = 5 + len + 2;
          if (buf.length < end) {
            return;
          }
          host = buf.subarray(5, 5 + len).toString();
        } else if (atyp === 1) {
          end = 4 + 4 + 2;
          if (buf.length < end) {
            return;
          }
          host = [...buf.subarray(4, 8)].join(".");
        } else {
          client.destroy();
          return;
        }
        const port = buf.readUInt16BE(end - 2);
        const rest = buf.subarray(end);
        stage = "done";
        client.off("data", onData);
        seen.push(`${host}:${port}`);
        const target = pipeTo(client, host, port, ports, () => {
          client.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]));
          if (rest.length) {
            target.write(rest);
          }
          target.pipe(client);
          client.pipe(target);
        });
      }
    };
    client.on("data", onData);
    client.on("error", () => client.destroy());
  });
  return { seen, server };
};
