# OS sandbox

Browser automation is no longer part of DevMoter FAST; see [Remote browser](./REMOTE_BROWSER.md). This page covers the sandbox for the tools DevMoter runs itself.

## OS sandbox policy

`DEVMOTER_SANDBOX` accepts:

- `off`: DevMoter does not apply the bubblewrap wrapper.
- `preferred` (default): DevMoter-owned agent tools use `bwrap` when it is available; if it is not installed, the tool can continue and the UI reports the downgrade.
- `required`: DevMoter-owned agent tools must run through `bwrap`; missing sandbox support fails closed.

The bwrap wrapper:

- binds the registered project as the tool workspace;
- mounts only explicitly granted extra directories;
- uses a private `/tmp`;
- unshares networking by default;
- enables network access only for tools whose function requires it.

### Command lifecycle hooks

Command hooks require explicit approval and fail closed unless bubblewrap and a registered
project boundary are available, even in `preferred` mode. Events without a `projectId`
cannot establish that boundary and are blocked by default. To explicitly allow unsandboxed
hooks, set `DEVMOTER_ALLOW_UNSANDBOXED_HOOKS=1`; this never overrides
`DEVMOTER_SANDBOX=required`. Notify-only hooks do not execute commands.

Command-hook decisions and results are recorded in `hook-audit.jsonl` in the user config
directory (`~/.config/opencode-pocket`). Audit write failures are logged and reported as
`auditError` on the hook result without discarding its execution or blocked status.

### External agent backends

Codex and OpenCode execute their own tools outside DevMoter's process boundary. DevMoter cannot truthfully claim that wrapping its own Node process also wraps every command those external backends may launch.

Therefore, when `DEVMOTER_SANDBOX=required`, DevMoter **fails closed** instead of silently downgrading:

- new Codex turns / steering are rejected;
- new OpenCode prompts and direct mutation routes are rejected;
- positive Codex command approvals are rejected;
- OpenCode `once` / `always` permission replies are rejected while `reject` remains available;
- queued/background DevMoter tasks targeting Codex or OpenCode are rejected before execution.

Use `preferred` when you want the external backends to keep using their own native security/sandbox model while still sandboxing DevMoter-owned tools where possible.
