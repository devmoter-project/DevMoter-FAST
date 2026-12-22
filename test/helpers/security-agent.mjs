/**
 * Importing this gives a test file a Security Agent stand-in that allows
 * everything, and points the servers it spawns (which inherit process.env) at
 * it. FAST refuses changes and runs without one. Refusals themselves are
 * covered in security-agent-enforcement*.test.mjs.
 */
import { once } from "node:events";
import http from "node:http";

const TOKEN = "dsasvc_" + "b".repeat(64);

const agent = http.createServer((req, res) => {
  req.resume();
  req.on("end", () => {
    const ok = req.headers.authorization === `Bearer ${TOKEN}`;
    const path = new URL(req.url, "http://agent").pathname;
    const body = !ok ? { error: "unauthorized" } : path === "/v1/authorize" ? { verdict: "allow", reason: "allowed" } : { allowed: true };
    res.writeHead(ok ? 200 : 401, { "content-type": "application/json", connection: "close" });
    res.end(JSON.stringify(body));
  });
});
agent.listen(0, "127.0.0.1");
await once(agent, "listening");
agent.unref();

process.env.DEVMOTER_SECURITY_AGENT_URL = `http://127.0.0.1:${agent.address().port}`;
process.env.DEVMOTER_FAST_SECURITY_AGENT_TOKEN = TOKEN;
