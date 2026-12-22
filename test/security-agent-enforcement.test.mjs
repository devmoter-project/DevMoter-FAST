import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createFastSecurityAgentBridge } from "../server/security-agent-bridge.mjs";
import { backgroundOperation, createSecurityEnforcement, requestOperation, rpcOperation } from "../server/security-agent-enforcement.mjs";
import { translateServerMessage } from "../src/i18n-core.mjs";
import { createLocalFixtureOwnerCookie } from "./helpers/local-owner-session.mjs";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const TOKEN = "dsasvc_" + "a".repeat(64);
const id = "0123abcd-0000-4000-8000-000000000000";

/** Security Agent stand-in that enforces the real contract's closed value sets. */
async function startAgent(decide = () => true) {
  const asked = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const answer = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const url = new URL(req.url, "http://agent");
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return answer(401, { error: "unauthorized" });
    if (url.pathname === "/v1/check") {
      assert.equal(url.searchParams.get("principal"), "service:fast");
      return answer(200, { allowed: true });
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    assert.deepEqual(body.subject, { kind: "service", id: "fast" });
    assert.equal(body.resource.kind, "system_operation");
    assert.equal(body.resource.module, "fast");
    assert.ok(["execute", "update", "delete"].includes(body.action));
    asked.push(`${body.action} ${body.resource.id}`);
    const allowed = decide(body);
    return answer(allowed ? 200 : 403, { verdict: allowed ? "allow" : "deny", reason: allowed ? "allowed" : "no_matching_grant" });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { asked, url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); return new Promise(done => server.close(done)); } };
}

test("every change needs a decision; reads and stopping work do not", () => {
  for (const path of ["/api/projects", "/api/dev/settings", "/api/opencode/api/session/ses_1/context"]) {
    assert.equal(requestOperation("GET", path), null);
  }
  for (const path of [
    `/api/user-automation/runs/${id}/cancel`, `/api/control/autopilot/${id}/pause`, `/api/control/autopilot/${id}/cancel`,
    `/api/tools-ai/runs/${id}/stop`, "/api/opencode/api/session/ses_1/interrupt", "/api/qwen/chat/cancel",
    "/api/antigravity/chat/cancel", "/api/integrations/antigravity/remote/stop", "/api/devin/notify", "/api/secrets/lock"
  ]) assert.equal(requestOperation("POST", path), null, path);
  assert.equal(requestOperation("DELETE", `/api/session-control/queue/${id}`), null);

  for (const [method, path, action] of [
    ["POST", "/api/opencode/api/session/ses_1/prompt", "execute"],
    ["POST", "/api/dev/verify", "execute"],
    ["POST", "/api/setup/execute", "execute"],
    ["POST", `/api/control/autopilot/${id}/resume`, "execute"],
    ["POST", "/api/codex/approval", "execute"],
    ["PUT", "/api/projects/p1/file", "update"],
    ["POST", "/api/safety/permissions", "update"],
    ["DELETE", "/api/projects/p1", "delete"],
    // An unknown route asks too, and no suffix or method makes it exempt.
    ["POST", "/api/new-feature", "update"],
    ["POST", "/api/projects/x/cancel", "update"],
    ["PUT", "/api/secrets/lock", "update"],
    ["POST", "/api/qwen/chat/cancel/extra", "execute"]
  ]) assert.equal(requestOperation(method, path)?.action, action, `${method} ${path}`);
  assert.ok(requestOperation("POST", `/api/${"x".repeat(5000)}`).id.length <= 200);

  for (const method of ["thread/list", "thread/read", "turn/interrupt", "model/list", "session/list"]) assert.equal(rpcOperation("codex", method), null);
  for (const method of ["turn/start", "turn/steer", "thread/start", "session/prompt", "anything/new"]) assert.equal(rpcOperation("codex", method).action, "execute");
});

test("without Security Agent nothing is changed or run; with it only an explicit allow passes", async t => {
  const work = backgroundOperation("schedule");
  const enforcement = config => createSecurityEnforcement(createFastSecurityAgentBridge(config, { timeoutMs: 500 }));
  const notConnected = { status: 503, code: "security_agent_not_connected" };
  await assert.rejects(enforcement(null).require(work), notConnected);
  await assert.rejects(enforcement(null).require(requestOperation("PUT", "/api/dev/settings")), notConnected);
  // Reads and stopping work need no decision, connected or not.
  await enforcement(null).require(requestOperation("GET", "/api/projects"));
  await enforcement(null).require(requestOperation("POST", "/api/qwen/chat/cancel"));

  let allow = true;
  const agent = await startAgent(() => allow);
  t.after(() => agent.close());
  await enforcement({ url: agent.url, token: TOKEN }).require(work);
  assert.deepEqual(agent.asked, ["execute background schedule"]);
  allow = false;
  await assert.rejects(enforcement({ url: agent.url, token: TOKEN }).require(work), { status: 403, code: "security_agent_denied" });
  await assert.rejects(enforcement({ url: agent.url, token: "" }).require(work), { status: 503, code: "security_agent_not_connected" });
  await assert.rejects(enforcement({ url: agent.url, token: "revoked" }).require(work), { status: 503, code: "security_agent_not_connected" });
  await assert.rejects(enforcement({ url: "http://127.0.0.1:1", token: TOKEN }).require(work), error => {
    assert.equal(error.code, "security_agent_unavailable");
    for (const language of ["ja", "zh-Hans", "zh-Hant"]) assert.notEqual(translateServerMessage(error.message, language), error.message);
    return true;
  });
});

test("the running server asks before changing anything and stays stoppable", { timeout: 60_000 }, async t => {
  let allow = false;
  const agent = await startAgent(() => allow);
  const home = await mkdtemp(join(tmpdir(), "devmoter-enforce-"));
  const probe = http.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise(done => probe.close(done));
  const tokenFile = join(home, "fast.token");
  await writeFile(tokenFile, TOKEN, { mode: 0o600 });
  const password = "enforcement-integration-password-1234";
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: repoRoot,
    env: {
      PATH: process.env.PATH, HOME: home, POCKET_HOST: "127.0.0.1", POCKET_PORT: String(port),
      DEVMOTER_AUTH_PASSWORD: password, DEVMOTER_CLI_LOW_MEMORY: "1",
      DEVMOTER_SECURITY_AGENT_URL: agent.url, DEVMOTER_FAST_SECURITY_AGENT_TOKEN_FILE: tokenFile
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill("SIGKILL"); await once(child, "exit"); }
    await agent.close();
    await rm(home, { recursive: true, force: true });
  });
  let log = "";
  child.stderr.on("data", chunk => { log += chunk; });
  await new Promise((ready, fail) => {
    child.stdout.on("data", chunk => { log += chunk; if (log.includes("DevMoter FAST:")) ready(); });
    child.once("exit", () => fail(new Error(log)));
  });

  const origin = `http://127.0.0.1:${port}`;
  const cookie = await createLocalFixtureOwnerCookie(home, origin);
  const call = (method, path, body, headers = { cookie }) => fetch(origin + path, {
    method, headers: { origin, "content-type": "application/json", "x-devmoter-operation-id": crypto.randomUUID(), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  assert.equal((await call("POST", "/api/projects", {}, {})).status, 401);
  assert.deepEqual(agent.asked, [], "a caller who is not signed in never reaches Security Agent");

  const refused = await call("PUT", "/api/dev/settings", {});
  assert.equal(refused.status, 403);
  assert.equal((await refused.json()).code, "security_agent_denied");
  for (const [path, method] of [["/api/codex/rpc", "thread/start"], ["/api/devin/rpc", "session/new"]]) {
    const answer = await call("POST", path, { method, params: path.includes("devin") ? { cwd: home, mcpServers: [] } : {} });
    assert.equal(answer.status, 403, `${path} ${await answer.clone().text()}`);
    assert.equal((await answer.json()).code, "security_agent_denied");
  }
  assert.equal((await call("GET", "/api/projects")).status, 200);
  const stop = await call("POST", `/api/control/autopilot/${id}/cancel`, {});
  assert.notEqual((await stop.json()).code, "security_agent_denied");

  allow = true;
  const before = agent.asked.length;
  assert.equal((await call("PUT", "/api/dev/settings", {})).status, 200);
  assert.equal(agent.asked[before], "execute PUT /api/dev/settings");

  await agent.close();
  const down = await call("PUT", "/api/dev/settings", {});
  assert.equal(down.status, 503);
  assert.equal((await down.json()).code, "security_agent_unavailable");
  assert.equal((await call("GET", "/api/projects")).status, 200, "reading still works");
});

test("the running server without Security Agent lets the owner sign in and read, but not change or run", { timeout: 60_000 }, async t => {
  const home = await mkdtemp(join(tmpdir(), "devmoter-unconnected-"));
  const probe = http.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise(done => probe.close(done));
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: repoRoot,
    env: {
      PATH: process.env.PATH, HOME: home, POCKET_HOST: "127.0.0.1", POCKET_PORT: String(port),
      DEVMOTER_AUTH_PASSWORD: "unconnected-integration-password-1234", DEVMOTER_CLI_LOW_MEMORY: "1"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill("SIGKILL"); await once(child, "exit"); }
    await rm(home, { recursive: true, force: true });
  });
  let log = "";
  child.stderr.on("data", chunk => { log += chunk; });
  await new Promise((ready, fail) => {
    child.stdout.on("data", chunk => { log += chunk; if (log.includes("DevMoter FAST:")) ready(); });
    child.once("exit", () => fail(new Error(log)));
  });

  const origin = `http://127.0.0.1:${port}`;
  const cookie = await createLocalFixtureOwnerCookie(home, origin);
  const call = (method, path, body) => fetch(origin + path, {
    method, headers: { cookie, origin, "content-type": "application/json", "x-devmoter-operation-id": crypto.randomUUID() },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  assert.equal((await call("GET", "/api/projects")).status, 200);
  for (const [method, path, body] of [
    ["PUT", "/api/dev/settings", {}],
    ["POST", "/api/codex/rpc", { method: "thread/start", params: {} }]
  ]) {
    const refused = await call(method, path, body);
    assert.equal(refused.status, 503, path);
    const payload = await refused.json();
    assert.equal(payload.code, "security_agent_not_connected");
    assert.match(payload.error, /Security Agent console/);
  }
  assert.equal((await call("POST", "/api/auth/logout", {})).status, 200);
});
