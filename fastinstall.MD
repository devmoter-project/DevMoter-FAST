# DevMoter FAST — Fast Install

The shortest supported path from a clean Linux environment to a private local DevMoter instance.

> [!IMPORTANT]
> DevMoter FAST is Alpha software for a single-user private host. Read [SECURITY.md](./SECURITY.md) before enabling remote access.

## 1. Prerequisites

Required:
- Git
- Node.js 22 + npm
- Python 3
- `curl`
- OpenCode CLI
- OpenAI Codex CLI

Optional:
- GitHub CLI (`gh`) for repository integration
- Tailscale for private phone access

Authenticate OpenCode/Codex using their supported upstream flows.

Preflight:

```bash
for cmd in git node npm python3 curl opencode codex; do
  command -v "$cmd" >/dev/null || echo "Missing: $cmd"
done
```

## 2. Clone and start

```bash
git clone https://github.com/devmoter-project/DevMoter-FAST.git
cd DevMoter-FAST
npm ci
bash scripts/start-pocket.sh
```

Open:

```text
http://127.0.0.1:8787
```

The launcher prepares/reuses private local authentication, builds the frontend, starts the localhost OpenCode runtime, starts DevMoter, and performs readiness checks. Codex app-server is launched locally over stdio when used.

## Connect to Security Agent (required before changes or runs)

FAST needs an allow from DevMoter Security Agent before it changes or runs anything. Without a connection, changes and runs are refused with `security_agent_not_connected`, including schedules, GitHub events, autopilot, queued messages, automation verification and hooks. Signing in, reading, stopping and cancelling keep working. This also applies if you update an earlier standalone FAST.

1. Start `devmoter-security serve` (`127.0.0.1:8801`).
2. Sign in to `http://127.0.0.1:8801/console` as the owner with a second factor, and press *Connect* on **FAST** under *Service connections*. The connection lasts 90 days by default; after that, connect again and restart FAST.
3. Start FAST with these settings:

```bash
DEVMOTER_SECURITY_AGENT_URL=http://127.0.0.1:8801 \
DEVMOTER_FAST_SECURITY_AGENT_TOKEN_FILE="$HOME/.devmoter/security/connections/fast.token" \
bash scripts/start-pocket.sh
```

With systemd, add this with `systemctl --user edit devmoter-fast.service`, then run `systemctl --user restart devmoter-fast.service`.

```ini
[Service]
Environment=DEVMOTER_SECURITY_AGENT_URL=http://127.0.0.1:8801
Environment=DEVMOTER_FAST_SECURITY_AGENT_TOKEN_FILE=%h/.devmoter/security/connections/fast.token
```

## 3. Private phone access

With Tailscale installed on the host and phone, inspect existing routes
before making any changes (never reset unrelated Serve/Funnel configuration):

```bash
tailscale serve status
tailscale serve get-config --all
```

When there is no conflicting route, add the private mapping:

```bash
tailscale serve --bg http://127.0.0.1:8787
tailscale serve status --json
```

If a route conflicts, stop and resolve it with the owner instead of clearing existing routes.

Open the resulting HTTPS URL from the same tailnet. Public tunnels/Funnel are not the recommended Alpha deployment.

## Installer and updates

Idempotent installer:

```bash
bash scripts/install.sh
```

Explicit safe update:

```bash
bash scripts/update.sh
```

The updater refuses dirty worktrees, uses fast-forward-only updates, preserves DevMoter config/state, validates the update, and keeps a recovery path.

## Optional systemd user service

```bash
bash scripts/install-systemd-user.sh
systemctl --user enable --now devmoter-fast.service
systemctl --user status devmoter-fast.service --no-pager -l
```

Use **`devmoter-fast.service`**. See [docs/operations.md](./docs/operations.md) for restart/log/update operations.

> [!NOTE]
> Manual-launch and systemd readiness parity is part of the active reliability audit. Validate the service on your host before relying on unattended startup.

## Validate

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

If startup fails:

```bash
journalctl --user -u devmoter-fast.service -n 100 --no-pager
cat ~/.config/opencode-pocket/opencode.log
cat ~/.config/opencode-pocket/pocket.log
```

Review logs before sharing them: local paths, repository names or other private information may appear.

For architecture and feature maturity, return to [README.md](./README.md).
