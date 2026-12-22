// Issue #1190: work that no one clicks for has to be refused by the running
// server too. Each background path is driven with Security Agent allowing,
// denying and not answering.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { once } from "node:events";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { createLocalFixtureOwnerCookie } from "./helpers/local-owner-session.mjs";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const TOKEN = "dsasvc_" + "c".repeat(64);

/**
 * Signed-in requests are always allowed so the fixtures can be set up.
 * `background` decides work started without a request: allow, deny or down.
 */
async function startAgent() {
  const agent = { background: "allow", asked: [] };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const answer = (status, body) => {
      res.writeHead(status, { "content-type": "application/json", connection: "close" });
      res.end(JSON.stringify(body));
    };
    if (new URL(req.url, "http://agent").pathname === "/v1/check") return answer(200, { allowed: true });
    const id = JSON.parse(Buffer.concat(chunks).toString("utf8")).resource.id;
    if (!id.startsWith("background ")) return answer(200, { verdict: "allow" });
    agent.asked.push(id);
    if (agent.background === "down") return req.socket.destroy();
    return agent.background === "allow" ? answer(200, { verdict: "allow" }) : answer(403, { verdict: "deny", reason: "no_matching_grant" });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  agent.url = `http://127.0.0.1:${server.address().port}`;
  agent.close = () => { server.closeAllConnections(); return new Promise(done => server.close(done)); };
  return agent;
}

async function until(read, label, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    assert.ok(Date.now() < deadline, `timed out waiting for ${label}`);
    await sleep(100);
  }
}

const readText = path => readFile(path, "utf8").catch(() => "");
const REFUSED = { deny: /did not allow/, down: /did not answer/ };

test("schedules, webhooks, autopilot, queued sends, verification and hooks obey Security Agent", { timeout: 180_000 }, async t => {
  const agent = await startAgent();
  const home = await mkdtemp(join(tmpdir(), "devmoter-background-"));
  const codexLog = join(home, "codex.log");
  const fakeCodex = join(home, "fake-codex.mjs");
  await writeFile(fakeCodex, `#!/usr/bin/env node
import readline from "node:readline";
import { appendFileSync } from "node:fs";
if (process.argv.includes("--version")) { console.log("0.0.0-test"); process.exit(0); }
const send = value => process.stdout.write(JSON.stringify(value) + "\\n");
readline.createInterface({ input: process.stdin }).on("line", line => {
  const message = JSON.parse(line);
  if (!("id" in message)) return;
  appendFileSync(${JSON.stringify(codexLog)}, message.method + "\\n");
  if (message.method === "thread/start") return send({ id: message.id, result: { thread: { id: "thread-1" } } });
  if (message.method === "thread/read") return send({ id: message.id, result: { thread: { status: "idle", turns: [] } } });
  if (message.method === "turn/start") {
    send({ id: message.id, result: { turn: { id: "turn-1" } } });
    // FAST listens for completion once it has the turn id, as with a real agent.
    return setTimeout(() => send({ method: "turn/completed", params: { threadId: message.params.threadId, turn: { id: "turn-1", status: "completed" } } }), 100);
  }
  send({ id: message.id, result: {} });
});
`);
  await chmod(fakeCodex, 0o755);

  const probe = http.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise(done => probe.close(done));
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: repoRoot,
    env: {
      PATH: process.env.PATH, HOME: home, POCKET_HOST: "127.0.0.1", POCKET_PORT: String(port),
      DEVMOTER_AUTH_PASSWORD: "background-integration-password-1234", DEVMOTER_CLI_LOW_MEMORY: "1",
      CODEX_BIN: fakeCodex, CODEX_CWD: home,
      DEVMOTER_SANDBOX: "off", DEVMOTER_ALLOW_UNSANDBOXED_HOOKS: "1",
      DEVMOTER_SECURITY_AGENT_URL: agent.url, DEVMOTER_FAST_SECURITY_AGENT_TOKEN: TOKEN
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
  const call = async (method, path, body) => {
    const response = await fetch(origin + path, {
      method, headers: { cookie, origin, "content-type": "application/json", "x-pocket-operation-id": randomUUID(), "x-devmoter-operation-id": randomUUID() },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const payload = await response.json();
    assert.ok(response.ok, `${method} ${path}: ${response.status} ${JSON.stringify(payload)}`);
    return payload;
  };
  const turns = async () => (await readText(codexLog)).split("\n").filter(line => line === "turn/start" || line === "thread/start").length;
  const runsOf = async sourceId => (await call("GET", "/api/control/runs")).runs.filter(run => run.sourceId === sourceId);
  const finished = run => run && !["queued", "running"].includes(run.status);

  await t.test("schedule: a refused run is recorded once per scheduled minute", async () => {
    agent.background = "deny";
    const { schedule } = await call("POST", "/api/control/schedules", { name: "s", cron: "* * * * *", timeZone: "UTC", task: "scheduled work" });
    const first = await until(async () => (await runsOf(schedule.id)).find(finished), "the scheduled run", 45_000);
    assert.equal(first.status, "failed");
    assert.match(first.summary, REFUSED.deny);
    // One more tick: at most one run per matching minute, never a retry loop.
    await sleep(31_000);
    const runs = await runsOf(schedule.id);
    const minutes = runs.map(run => Math.floor(run.createdAt / 60_000));
    assert.equal(new Set(minutes).size, minutes.length, "a refused schedule was run again within its minute");
    await call("PATCH", `/api/control/schedules/${schedule.id}`, { enabled: false });
    assert.equal(await turns(), 0);

    // The history retry goes through the same executor as the tick.
    for (const [mode, status] of [["down", "failed"], ["allow", "completed"]]) {
      agent.background = mode;
      const { runId } = await call("POST", `/api/control/runs/${first.id}/retry`, { confirm: true });
      const run = await until(async () => (await runsOf(schedule.id)).find(item => item.id === runId && finished(item)), `the ${mode} retry`);
      assert.equal(run.status, status, run.summary);
      if (mode === "down") {
        assert.match(run.summary, REFUSED.down);
        assert.equal(await turns(), 0);
      }
    }
  });

  await t.test("GitHub webhook trigger", async () => {
    const { trigger, secret } = await call("POST", "/api/control/triggers", { name: "t", source: "github.webhook", event: "push", task: "webhook work", minIntervalMs: 1000 });
    for (const mode of ["deny", "down", "allow"]) {
      agent.background = mode;
      const before = await turns();
      const known = new Set((await runsOf(trigger.id)).map(run => run.id));
      await sleep(1100);
      const raw = JSON.stringify({ delivery: mode });
      const response = await fetch(`${origin}/api/control/events/github`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-github-event": "push", "x-hub-signature-256": "sha256=" + createHmac("sha256", secret).update(raw).digest("hex") },
        body: raw
      });
      assert.equal(response.status, 202);
      const run = await until(async () => (await runsOf(trigger.id)).find(item => !known.has(item.id) && finished(item)), `the ${mode} webhook run`);
      assert.equal(run.status, mode === "allow" ? "completed" : "failed", run.summary);
      if (mode !== "allow") {
        assert.match(run.summary, REFUSED[mode]);
        assert.equal(await turns(), before);
      }
    }
  });

  await t.test("autopilot", async () => {
    for (const mode of ["deny", "down", "allow"]) {
      agent.background = mode;
      const before = await turns();
      const { run } = await call("POST", "/api/control/autopilot", { task: "autopilot work", maxTurns: 1 });
      const done = await until(async () => (await call("GET", "/api/control/runs")).runs.find(item => item.id === run.id && finished(item)), `the ${mode} autopilot`);
      assert.equal(done.status, mode === "allow" ? "completed" : "failed", done.summary);
      if (mode !== "allow") {
        assert.match(done.summary, REFUSED[mode]);
        assert.equal(await turns(), before);
      }
    }
  });

  await t.test("queued send: a refused item stays for review and says why", async () => {
    for (const mode of ["deny", "down", "allow"]) {
      agent.background = mode;
      const before = await turns();
      const sessionId = `session-${mode}`;
      const { item } = await call("POST", "/api/session-control/queue", { backend: "codex", sessionId, text: "queued work" });
      const state = await until(async () => {
        const current = await call("GET", "/api/session-control/state");
        const queued = current.queue.find(entry => entry.id === item.id);
        return (mode === "allow" ? !queued : queued?.status === "needs-review") && current;
      }, `the ${mode} queue dispatch`);
      if (mode === "allow") {
        assert.equal(await turns(), before + 1);
      } else {
        assert.ok(state.events.some(event => event.sessionKey === `codex:${sessionId}` && REFUSED[mode].test(event.detail)));
        assert.equal(await turns(), before);
      }
    }
  });

  await t.test("automation verification and approved hooks", async () => {
    const verified = join(home, "verified");
    const hooked = join(home, "hooked");
    const touch = path => ["-e", `require("fs").appendFileSync(${JSON.stringify(path)}, "x")`];
    agent.background = "allow";
    const { project } = await call("POST", "/api/projects", { action: "create", path: join(home, "project") });
    await call("PUT", "/api/dev/settings", { verification: { commands: [{ id: "v", name: "v", command: process.execPath, args: touch(verified) }] } });
    await call("PUT", "/api/user-automation", {
      hooks: [{ name: "h", event: "verification-complete", kind: "command", approved: true, command: process.execPath, args: touch(hooked) }],
      recipes: [
        { id: "verify-only", steps: [{ type: "verify" }] },
        { id: "hook-only", steps: [{ type: "hook", event: "verification-complete" }] }
      ]
    });
    for (const [recipe, marker] of [["verify-only", verified], ["hook-only", hooked]]) {
      for (const mode of ["deny", "down", "allow"]) {
        agent.background = mode;
        const before = await readText(marker);
        const { run } = await call("POST", `/api/user-automation/recipes/${recipe}/run`, { projectId: project.id });
        const done = await until(async () => {
          const current = (await call("GET", `/api/user-automation/runs/${run.id}`)).run;
          return !["queued", "running"].includes(current.status) && current;
        }, `the ${mode} ${recipe} run`);
        assert.equal(done.status, mode === "allow" ? "completed" : "failed", JSON.stringify(done.results));
        if (mode === "allow") {
          assert.equal(await readText(marker), before + "x");
        } else {
          assert.match(done.results[0].summary, REFUSED[mode]);
          assert.equal(await readText(marker), before, `${recipe} ran its command while ${mode}`);
        }
      }
    }
  });
});
