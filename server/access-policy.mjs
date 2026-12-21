// Apply only after the owner session and request origin have been verified.
const routine = /^\/api\/(?:office\/documents(?:\/[a-f0-9-]{36}(?:\/(?:download|rename|pdf-op))?)?|knowledge\/notes(?:\/[A-Za-z0-9_-]+)?)$/;
const elevated = /^\/api\/(?:terminal|github|agent-runs|agent-fleets|codex\/approval|setup\/execute|projects\/[^/]+\/git)(?:\/|$)/;

export function accessLevel(path, method) {
  if (path !== '/api/knowledge/notes/rebuild' && routine.test(path) && ['GET','POST','PATCH','PUT'].includes(method)) return 1;
  if (path === '/api/secrets' || path.startsWith('/api/secrets/')) return 4;
  if (elevated.test(path) || path.startsWith('/api/office/') || path.startsWith('/api/knowledge/')) return 3;
  return 2;
}

// Writes that can start host commands or coding agents, directly or later through a
// stored setting, schedule or trigger. A Basic password alone is not enough for these;
// they need a registered device or a stronger owner session. The signed GitHub webhook
// is routed before this check and authenticates with its own HMAC.
const hostExecution = /^\/api\/(?:dev|control|automation|user-automation|system\/cli-mode)(?:\/|$)/;

export function isHostExecutionMutation(path, method) {
  return method !== 'GET' && method !== 'HEAD' && hostExecution.test(path);
}

export function checkWorkspaceAccess(level, method, path, session, now = Date.now()) {
  if (level < 3 || path === '/api/secrets/lock' || path === '/api/secrets/status') return null;
  const passkey = session?.assurance === 'passkey' || session?.assurance === 'home-passkey';
  if (!passkey && session?.assurance !== 'home-mfa') return 'mfa-required';
  // Do not interrupt an established terminal on every keystroke or block stopping work.
  if (method === 'GET' || /^\/api\/office\/ai\/runs\/[a-f0-9-]{36}\/stop$/.test(path) || (method === 'POST' && /^\/api\/terminal\/sessions\/[^/]+\/input$/.test(path))) return null;
  const at = session.assurance === 'home-passkey' ? session.passkeyAt : session.createdAt;
  if (!passkey || !Number.isSafeInteger(at) || at > now || now - at >= 300_000) return 'passkey-required';
  return null;
}
