/**
 * Asks DevMoter Security Agent before FAST changes something or runs something.
 *
 * Every operation below needs an explicit allow: no
 * DEVMOTER_SECURITY_AGENT_URL, a missing token, an agent that is down and an
 * unreadable answer all refuse. Reads are never asked, and neither is stopping
 * work, so a running agent can always be stopped. Signing in is handled before
 * this check.
 */

const NAME = "[^/]+";
const exact = (...paths) => new RegExp(`^(?:${paths.join("|")})$`);

// Stops, withdraws or locks something. Matched as whole paths so that a new
// route does not become exempt because of how its name ends.
const STOP_POST = exact(
  `/api/user-automation/runs/${NAME}/cancel`,
  `/api/control/autopilot/${NAME}/(?:pause|cancel)`,
  `/api/tools-ai/runs/${NAME}/stop`,
  `/api/opencode/api/session/${NAME}/interrupt`,
  "/api/qwen/chat/cancel",
  "/api/antigravity/chat/cancel",
  "/api/integrations/antigravity/remote/stop",
  "/api/devin/notify", // the route accepts session/cancel only
  "/api/secrets/lock"
);
const STOP_DELETE = exact(`/api/session-control/queue/${NAME}`);

// Page state sent as POST; changes and starts nothing.
const PAGE_STATE = exact("/api/push/visibility", "/api/push/pending");

// One path carries both reads and turns: the route asks once it knows the method.
const RPC = exact("/api/codex/rpc", "/api/devin/rpc");
const RPC_FREE = new Set([
  "thread/list", "thread/read", "thread/loaded/list", "turn/interrupt", "model/list", "account/rateLimits/read",
  "plugin/list", "plugin/installed", "mcpServerStatus/list", "skills/list",
  "session/list"
]);

const RUNS = /^\/api\/(?:advanced|antigravity|automation|browser|codex|control|dev|devin|integrations|llm|opencode|qwen|session-control|setup|system|terminal|tools-ai|user-automation|workflow|workspace-control)(?:\/|$)/;

const MAX_ID = 200;

/** The operation a request needs a decision for, or null when it needs none. */
export function requestOperation(method, path) {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null;
  if (method === "POST" && (STOP_POST.test(path) || PAGE_STATE.test(path) || RPC.test(path))) return null;
  if (method === "DELETE" && STOP_DELETE.test(path)) return null;
  const id = `${method} ${path}`.slice(0, MAX_ID);
  if (method === "DELETE") return { op: "mutation", action: "delete", id };
  return RUNS.test(path) ? { op: "tool_execution", action: "execute", id } : { op: "mutation", action: "update", id };
}

/** The operation a Codex or Devin RPC needs a decision for, or null for reads and interrupts. */
export function rpcOperation(backend, method) {
  if (RPC_FREE.has(method)) return null;
  return { op: "tool_execution", action: "execute", id: `${backend} ${String(method)}`.slice(0, MAX_ID) };
}

/** Work started by a schedule, trigger, queue or hook rather than by a request. */
export function backgroundOperation(kind) {
  return { op: "tool_execution", action: "execute", id: `background ${kind}`.slice(0, MAX_ID) };
}

// The page translates these by their exact text (src/i18n-core.mjs).
const MESSAGES = {
  not_connected: "FAST is not connected to Security Agent. Connect FAST in the Security Agent console, set the FAST connection settings (see README), then restart FAST.",
  unavailable: "Security Agent did not answer, so nothing was done. Check that Security Agent is running.",
  denied: "Security Agent did not allow this operation."
};

function refusal(reason) {
  const text = String(reason || "");
  const kind = /not_configured|no_token|missing_service_token|http_401|^unauthorized$/.test(text) ? "not_connected"
    : /unavailable|unreachable|timeout|invalid_|malformed|oversized|mismatch|http_/.test(text) ? "unavailable"
      : "denied";
  return Object.assign(new Error(MESSAGES[kind]), {
    status: kind === "denied" ? 403 : 503,
    code: `security_agent_${kind}`,
    reason: text
  });
}

/** `bridge` is `createFastSecurityAgentBridge(...)`. */
export function createSecurityEnforcement(bridge) {
  return {
    configured: bridge.configured,
    /** Resolves when `operation` may go ahead; otherwise throws with `status` and `code`. */
    async require(operation) {
      if (!operation) return;
      if (!bridge.configured) throw refusal("security_agent_not_configured");
      const check = await bridge.checkOperation(operation.op);
      if (check.allowed !== true) throw refusal(check.reason);
      const decision = await bridge.authorizeExecution({
        action: operation.action,
        resource: { kind: "system_operation", id: operation.id, module: "fast" }
      });
      if (decision.allowed !== true) throw refusal(decision.reason);
    }
  };
}
