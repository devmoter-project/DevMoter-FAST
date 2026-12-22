import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isHostExecutionMutation } from "../server/access-policy.mjs";
import { hostVerificationEnv, verificationExecutionPlan } from "../server/verification-sandbox.mjs";
import "./helpers/security-agent.mjs";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const password = "host-execution-gate-password";
const authorization = `Basic ${Buffer.from(`devmoter:${password}`).toString("base64")}`;

test("writes that can start host commands are classified, reads and other routes are not", () => {
  for (const [method, path] of [
    ["PUT", "/api/dev/settings"], ["POST", "/api/dev/verify"], ["DELETE", "/api/dev/mcp"],
    ["POST", "/api/control/triggers"], ["PATCH", "/api/control/schedules/s1"],
    ["POST", "/api/automation/tasks"], ["PUT", "/api/user-automation"],
    ["POST", "/api/user-automation/recipes/r1/run"], ["PUT", "/api/system/cli-mode"],
  ]) assert.equal(isHostExecutionMutation(path, method), true, `${method} ${path}`);
  for (const [method, path] of [
    ["GET", "/api/dev/settings"], ["HEAD", "/api/control/runs"], ["GET", "/api/automation/projects"],
    ["POST", "/api/devices/bootstrap"], ["POST", "/api/development"], ["POST", "/api/projects"],
  ]) assert.equal(isHostExecutionMutation(path, method), false, `${method} ${path}`);
});

test("host-mode verification drops credentials and loader variables", async () => {
  const env = {
    PATH: "/usr/bin", HOME: "/home/u", LC_ALL: "C", DEVMOTER_AUTH_PASSWORD: "x", OPENAI_API_KEY: "x",
    GITHUB_TOKEN: "x", NODE_OPTIONS: "--require=/x", LD_PRELOAD: "/x", LC_SECRET_1: "x", CI: undefined,
  };
  const expected = { PATH: "/usr/bin", HOME: "/home/u", LC_ALL: "C" };
  assert.deepEqual(hostVerificationEnv(env), expected);
  const plan = await verificationExecutionPlan({ projectPath: "/p", command: "node", args: [], env });
  assert.equal(plan.mode, "host");
  assert.deepEqual(plan.env, expected);
});

async function freePort() {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  return port;
}

test("a Basic password alone cannot reach host execution, and a registered device never sees the server env", async () => {
  const home = await mkdtemp(join(tmpdir(), "devmoter-gate-1174-"));
  const projectDir = join(home, "project");
  await mkdir(projectDir);
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: repoRoot,
    env: {
      ...process.env, HOME: home, POCKET_HOST: "127.0.0.1", POCKET_PORT: String(port),
      CODEX_BIN: "__devmoter_test_codex_not_started__", DEVMOTER_AUTH_PASSWORD: password,
      DEVMOTER_PUBLIC_ORIGIN: "", DEVMOTER_SANDBOX: "", DEVMOTER_VERIFICATION_SANDBOX: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const exited = once(child, "exit");
  let output = "";
  child.stdout.on("data", chunk => { output += chunk; });
  child.stderr.on("data", chunk => { output += chunk; });

  let operation = 0;
  const call = async (method, path, body, token) => {
    operation += 1;
    const response = await fetch(origin + path, {
      method,
      headers: {
        authorization, origin, "content-type": "application/json",
        "x-pocket-operation-id": `gate-1174-${operation}`,
        ...(token ? { cookie: `devmoter_device=${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null,
      deviceToken: /^devmoter_device=([^;]+)/.exec(response.headers.get("set-cookie") || "")?.[1] };
  };

  try {
    const deadline = Date.now() + 15_000;
    while (!output.includes("DevMoter FAST:")) {
      assert.ok(child.exitCode === null && Date.now() < deadline, output);
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    const settings = { verification: { commands: [{
      name: "env", command: process.execPath, args: ["-e", "console.log(JSON.stringify(process.env))"],
    }] } };
    for (const [method, path, body] of [
      ["PUT", "/api/dev/settings", settings], ["POST", "/api/dev/verify", { projectId: "p" }],
      ["POST", "/api/dev/repair", {}], ["POST", "/api/dev/mcp", {}],
      ["POST", "/api/control/triggers", {}], ["POST", "/api/control/schedules", {}],
      ["POST", "/api/control/autopilot", {}], ["POST", "/api/automation/tasks", {}],
      ["PUT", "/api/user-automation", {}], ["POST", "/api/user-automation/recipes/r/run", {}],
    ]) {
      for (const token of [undefined, "not-a-registered-device"]) {
        const refused = await call(method, path, body, token);
        assert.equal(refused.status, 403, `${method} ${path}`);
        assert.equal(refused.body.error, "device-required", `${method} ${path}`);
      }
    }
    const untouched = await call("GET", "/api/dev/settings");
    assert.equal(untouched.status, 200, "reads stay available");
    assert.deepEqual(untouched.body.settings.verification.commands, []);

    const device = await call("POST", "/api/devices/bootstrap", { name: "gate-test" });
    assert.ok(device.deviceToken, JSON.stringify(device));
    const project = await call("POST", "/api/projects", { path: projectDir }, device.deviceToken);
    assert.ok(project.body.project?.id, JSON.stringify(project));
    assert.equal((await call("PUT", "/api/dev/settings", settings, device.deviceToken)).status, 200);
    const verified = await call("POST", "/api/dev/verify", { projectId: project.body.project.id }, device.deviceToken);
    assert.equal(verified.status, 200, JSON.stringify(verified));
    const result = JSON.stringify(verified.body);
    assert.match(result, /"executionMode":"host"/);
    assert.match(result, /PATH/, "the command ran and printed its environment");
    assert.doesNotMatch(result, new RegExp(password));
    assert.doesNotMatch(result, /DEVMOTER_AUTH_PASSWORD/);
  } finally {
    child.kill("SIGTERM");
    await exited;
    await rm(home, { recursive: true, force: true });
  }
});
