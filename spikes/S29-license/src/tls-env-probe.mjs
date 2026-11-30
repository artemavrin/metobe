// Child process for net-time.test.ts: how TLS env vars from compose.yml affect a request.
// argv: <port> <mode>. mode "app" — undici Agent with defaults, as the chat's fetch (net-transport directAgent);
// mode "probe" — the time probe: Node's bundled roots and explicit rejectUnauthorized.
import tls from "node:tls";
import { Agent, buildConnector, request } from "undici";

const [port, mode] = process.argv.slice(2);
const lookup = (_host, opts, cb) =>
  opts.all ? cb(null, [{ address: "127.0.0.1", family: 4 }]) : cb(null, "127.0.0.1", 4);
const connect =
  mode === "probe"
    ? buildConnector({ ca: [...tls.rootCertificates], lookup, rejectUnauthorized: true })
    : buildConnector({ lookup });
const dispatcher = new Agent({ connect });
try {
  const res = await request(`https://api.provider.test:${port}/v1/models`, { dispatcher, method: "HEAD" });
  await res.body.dump();
  console.log(JSON.stringify({ date: res.headers.date, ok: true }));
} catch (error) {
  let e = error;
  while (e?.cause && !e.code?.match?.(/CERT|SIGN|ALTNAME/)) e = e.cause;
  console.log(JSON.stringify({ code: e?.code ?? String(error), ok: false }));
}
await dispatcher.close();
