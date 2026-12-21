import { realpath } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { buildBubblewrapCommand } from "./advanced-features.mjs";

const protectedRoots = ["/usr", "/bin", "/lib", "/lib64", "/etc", "/run", "/proc", "/dev", "/sys"];
const broadRoots = new Set(["/", "/home", "/root", "/tmp", "/var", "/opt", "/mnt", "/media", "/srv"]);

// Host-mode commands need a usable toolchain, but not the server's own credentials.
// Only these names pass through; everything else (DEVMOTER_*, provider keys, tokens,
// NODE_OPTIONS, LD_PRELOAD, ...) is dropped.
const HOST_ENV_ALLOWLIST = new Set([
  "PATH", "HOME", "USER", "LOGNAME", "SHELL", "TERM", "TZ", "LANG", "LANGUAGE", "TMPDIR", "CI",
  "XDG_CACHE_HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_RUNTIME_DIR",
  "NVM_DIR", "VOLTA_HOME", "PNPM_HOME", "PYENV_ROOT", "VIRTUAL_ENV", "JAVA_HOME",
  "GOPATH", "GOROOT", "CARGO_HOME", "RUSTUP_HOME", "ANDROID_HOME",
  "SSL_CERT_FILE", "SSL_CERT_DIR", "NODE_EXTRA_CA_CERTS",
  "SystemRoot", "COMSPEC", "PATHEXT", "TEMP", "TMP", "USERPROFILE", "APPDATA", "LOCALAPPDATA",
]);

export function hostVerificationEnv(env) {
  return Object.fromEntries(Object.entries(env)
    .filter(([key, value]) => value !== undefined && (HOST_ENV_ALLOWLIST.has(key) || /^LC_[A-Z]+$/.test(key))));
}

export async function verificationExecutionPlan({ projectPath, command, args, env = process.env, spawn }) {
  const requested = String(env.DEVMOTER_VERIFICATION_SANDBOX || "").toLowerCase();
  if (requested && requested !== "required") {
    throw new Error("Unsupported DEVMOTER_VERIFICATION_SANDBOX value");
  }
  const required = requested === "required" ||
    String(env.DEVMOTER_SANDBOX || "").toLowerCase() === "required";
  if (!required) {
    return { command, args, cwd: projectPath, env: hostVerificationEnv(env), mode: "host" };
  }
  if (typeof projectPath !== "string" || !isAbsolute(projectPath)) {
    throw new Error("Isolated verification requires a registered absolute project path");
  }
  const cwd = await realpath(projectPath);
  if (broadRoots.has(cwd) || protectedRoots.some(root => cwd === root || cwd.startsWith(root + "/"))) {
    throw new Error("Isolated verification requires a dedicated project directory");
  }
  const wrapped = buildBubblewrapCommand({
    projectPath: cwd,
    command,
    args,
    grants: [],
    allowNetwork: false,
    failClosed: true,
    unsharePid: true,
    privateRuntime: true,
    env,
    ...(spawn ? { spawn } : {}),
  });
  // Use a deliberately small, fixed process environment for the wrapper and
  // its payload. No inherited provider keys, home path or loader variables.
  return {
    command: wrapped.command,
    args: wrapped.args,
    cwd,
    env: {
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: "/tmp",
      TMPDIR: "/tmp",
      LANG: "C.UTF-8",
    },
    mode: "bubblewrap",
  };
}
