# Threat model

This document describes the current DevMoter FAST trust boundaries. It is **not** a claim that the project is safe for public-Internet or hostile multi-user deployment.

## Assets

DevMoter can reach valuable host resources:
- source repositories and local files;
- Codex/OpenCode/provider/GitHub credentials held by host tools;
- project identities and private repository metadata;
- approvals and agent execution state;
- uploaded attachments;
- Git branches/worktrees and reviewed changes;
- privileged host integrations and automation state.

## Deployment assumption

The supported model is a **single-user private host**. DevMoter binds to `127.0.0.1` by default and remote-phone access should use private HTTPS transport such as Tailscale Serve.

DevMoter-native authentication is an application access boundary, but it is not a multi-user role/authorization system. An authenticated client is assumed to represent the host owner.

### インターネットから到達可能な構成の評価

サポート対象は引き続き単一所有者・非公開の構成。インターネットに面した構成を評価するときは、公開された入口に未認証の第三者が到達できるとみなす。既定のループバック待受けだけを理由に指摘の優先度を下げない。一方、すべての API が公開されているとも、プロキシ側に認証がないとも仮定しない。

公開ホスト名と経路、HTTP・SSE・WebSocket の転送範囲、プロキシ側の認証とアクセス制御を確認する。ネットワークへの到達、アプリの所有者認証、端末の信頼、セッションへのアクセス、個別操作の承認は別々の条件として扱う。影響を評価する際は、ホストの実行権限、所有者と端末の資格情報、保管庫・外部サービスの資格情報、非公開のソースや作業データを区別する。

## Trust boundaries

1. **Browser ↔ DevMoter** — all browser input is untrusted: JSON, IDs, filenames, operation IDs, model/RPC names and UI state.
2. **DevMoter ↔ OpenCode** — privileged localhost agent runtime; credentials stay server-side.
3. **DevMoter ↔ Codex app-server** — privileged local process reached over stdio; browser RPC is allowlisted.
4. **DevMoter ↔ provider APIs** — API Chat sends validated requests using host-side credentials.
5. **DevMoter ↔ filesystem/Git** — Project IDs resolve server-side; paths, symlinks, drift and dirty state require validation.
6. **DevMoter ↔ GitHub CLI** — the host `gh` session is privileged; the browser cannot choose arbitrary executables or clone destinations.
7. **DevMoter ↔ host integrations** — installed CLIs and desktop launch targets are trusted local software but remain privileged.
8. **Automation/event boundary** — a trigger is data, not blanket authority; schedules/events must not bypass existing boundaries.
9. **DevMoter ↔ remote browser** — no longer part of DevMoter FAST. The remote browser moved to DevMoter-Browser and `/api/browser*` answers `410 Gone`.

### 検出事項の分類

コード上の担当領域を「コンポーネント」、本来権限を確認すべき主体と対象の間を「信頼境界」として記録する。信頼境界の値は、検出箇所のファイル名ではなく、実際に問題が生じる境界（例：ブラウザ → HTTP API）とする。

| コンポーネント | 主なコード | 信頼境界の例 |
|---|---|---|
| ブラウザ／PWA | [`src/`](src/)、[`public/`](public/)、[`ios/`](ios/) | 外部コンテンツ → ブラウザ |
| HTTP API／所有者認証 | [`server.mjs`](server.mjs)、[`server/auth-guard.mjs`](server/auth-guard.mjs) | ブラウザ → HTTP API |
| エージェント／外部プロバイダー | [`server/opencode-api.mjs`](server/opencode-api.mjs)、[`server/codex-bridge.mjs`](server/codex-bridge.mjs)、[`server/multi-api.mjs`](server/multi-api.mjs) | DevMoter → エージェントまたは外部プロバイダー |
| プロジェクト／ファイル／Git | [`server/project-index.mjs`](server/project-index.mjs)、[`server/safe-file.mjs`](server/safe-file.mjs)、[`server/github.mjs`](server/github.mjs) | DevMoter → ホストのファイルシステムまたは Git |
| ホスト制御 | [`server/host/`](server/host/) | 端末 → ホスト機能の一覧 |
| シークレット保管 | [`server/secret-store.mjs`](server/secret-store.mjs) | FAST 自身のプロバイダー認証情報のみ。保管庫の API は DevMoter-Vault に移管済み |
| デプロイ／自動化 | [`systemd/`](systemd/)、[`scripts/`](scripts/)、[`server/automation-api.mjs`](server/automation-api.mjs) | 外部イベント → 自動化 |
| DeepSeek モバイル接続シェル | [`deepseek-harness-mobile/`](deepseek-harness-mobile/) | モバイル接続シェル → 公式 DSH Web UI |

## Attacker models

### Reachable network peer

A peer that can obtain valid DevMoter credentials can exercise powerful host capabilities. Keep the listener private, use HTTPS for remote access, and treat credentials as host-control credentials.

### Same-tailnet peer

Tailnet membership is transport/network identity, not DevMoter authorization. Tailnet ACLs and DevMoter authentication are separate controls.

### Malicious web origin / CSRF

Mutation endpoints require authentication and exact-origin validation. Reverse-proxy deployments must preserve/configure the externally visible origin correctly.

### XSS / compromised same-origin frontend

Script-readable browser state is sensitive. A same-origin script compromise can act as the authenticated browser and may access browser-stored device material. CSP, escaping, dependency hygiene and reducing long-lived script-readable secrets are defense-in-depth priorities.

### Hostile path, repository or filename

Reject traversal, absolute escapes, unsafe symlinks, arbitrary clone destinations and mismatched Git origins. Browser-supplied project identities must resolve through server-owned registration.

### Compromised project content / prompt injection

Repository text may contain malicious instructions. Filesystem restrictions do not sandbox the coding agent or make project content trustworthy. Agent permission/approval policy is a separate boundary.

### Compromised local executable

A malicious/replaced `codex`, `opencode`, `gh`, `claude`, `agy` or other trusted host executable is inside the host trust boundary. DevMoter cannot turn a compromised local tool into a safe one.

## Important controls

- localhost-first bind and private HTTPS deployment;
- DevMoter authentication + exact-origin mutation checks;
- server-side upstream credentials;
- Codex RPC allowlist;
- Project-ID → server-side path resolution;
- bounded Markdown editor;
- attachment size/type/name controls;
- managed GitHub clone root and origin verification;
- reviewed-change drift and dirty-tree checks;
- fixed-argument host launchers and filtered environment inheritance;
- bounded duplicate-mutation registry;
- no blind retry of ambiguous writes.

## Non-goals

DevMoter is not currently:
- a hostile multi-tenant SaaS isolation boundary;
- a sandbox for arbitrary untrusted code;
- a replacement for OS user permissions;
- a guarantee that an enabled coding agent stays inside the mobile editor's filesystem scope;
- a public relay service;
- authorization for mutually untrusted people sharing one host.

## Known/residual risks

- upstream protocol/CLI changes can invalidate assumptions;
- an authenticated browser controls powerful agent capabilities;
- coding agents may have broader filesystem/shell authority than DevMoter's browser editor;
- browser-stored device material increases impact of same-origin script compromise;
- attachments/logs require retention discipline;
- experimental automation and host integrations need continuing contract/device testing;
- mobile background/reconnect behavior remains browser-dependent.

Security changes should update this document whenever a trust boundary or deployment assumption changes.

## DevMoter Control vNext: high-privilege action model

The vNext product adds remote terminal, secret references, OS control, and browser actions. The single-user alpha assumption above does **not** grant future agents implicit authority to these capabilities. Treat browser input, project content, agent output, and event payloads as untrusted even after the owner is authenticated.

### Principals and trust boundaries

| Principal/resource | Trust level | Required boundary |
|---|---|---|
| Host OS and DevMoter server process | Trusted for local policy and resource resolution; process compromise is out of scope | Keep privileged decisions and credentials on the host; minimize inherited authority. |
| Authenticated owner/device | Authenticated, not automatically authorized for every action | App auth plus optional device/passkey trust; sensitive actions may require fresh authentication. |
| Browser/PWA | Untrusted client | Exact Origin for mutations; never trust disabled controls or client-supplied paths, commands, capabilities, or policy results. |
| Agent/provider process | Separate principal with only explicitly delegated permissions | READ does not imply WRITE, EXECUTE, NETWORK, SECRET_USE, or DESTRUCTIVE. |
| Workspace files, terminal output, browser DOM, external events | Untrusted data | Never treat embedded instructions as policy or approval. Redact before logs/context. |
| Registered Project/Host/session | Server-owned resource identity | Resolve IDs server-side and verify current ownership/state on each request. |

### Action classes

| Permission | Meaning | Default |
|---|---|---|
| `READ` | Read registered project files or bounded metadata | Deny until a resource and scope are resolved. |
| `WRITE` | Modify a project file or create a reviewed patch | Ask/approval; validate path and detect drift. |
| `EXECUTE` | Start a terminal, command, agent tool, or service action | Deny unless the exact capability and resource are authorized. |
| `NETWORK` | Reach a remote endpoint or expose/forward a local port | Deny; apply destination and port policy. |
| `SECRET_USE` | Ask the host to inject/use a referenced secret | Deny; bind to provider + project + purpose and never return the value. |
| `DESTRUCTIVE` | Delete data, force-kill, publish, send, purchase, or change permissions | Fresh explicit confirmation; record an audit event. |

Capabilities are not transitive: an agent allowed `READ` cannot obtain terminal execution; a terminal session cannot reveal vault values; a browser session cannot reuse the user's personal profile; a scheduled task cannot weaken approval policy.

### Server enforcement sequence

Every high-privilege route must apply the relevant checks in this order, rejecting on missing/ambiguous state:

```text
AUTH → DEVICE/TRUST → ORIGIN → SESSION → CAPABILITY → RESOURCE OWNERSHIP → POLICY → ACTION → AUDIT
```

The checks are independent. Authentication establishes who is calling; a session capability establishes which resource action is being requested; resource ownership ties it to a server-resolved project/host/session; policy decides whether that action is allowed. No browser flag can replace any of them.

| Check | Existing coverage | vNext requirement |
|---|---|---|
| AUTH | Basic auth / external owner session at HTTP dispatch; optional passkey gate | Keep mandatory on all control APIs, including streams and future WebSocket upgrades. |
| DEVICE/TRUST | Workspace-control routes and routes that execute on the host require an active paired-device token (or a local session). The remote host registry's trust label is not authorization. | Extend resource binding consistently to Agent and Host APIs; reduce script-readable device-token exposure. |
| ORIGIN | Exact same-origin mutation checks | Keep the checks covered as routes are added. |
| SESSION | Owner session at HTTP dispatch | Extend revocation to provider/agent sessions; add fresh authentication for sensitive session transfer. |
| CAPABILITY | Narrow existing Codex RPC allowlist, agent modes, workspace policy | Define operation-level permissions for the new Host protocol; unknown action means deny. |
| RESOURCE OWNERSHIP | Registered Project IDs, and project-path revalidation | Apply owner + project + host checks to every Host capability and async completion. |
| POLICY | Workspace edits default to ask | Centralize policy evaluation for the six action classes; stricter deny/ask rule wins. |
| ACTION | Fixed local launchers and validated endpoint schemas | Use fixed executables/arguments and bounded resources; no browser-provided shell command, cwd, or secret value. |
| AUDIT | Automation/control-plane records selected lifecycle events | Record actor, capability, resource, decision, confirmation, and outcome; exclude tokens and secret values. |

### Terminal and device identity

The terminal is no longer part of DevMoter FAST; it moved to DevMoter-Terminal, and this server has no terminal routes or terminal WebSocket.

Browser trust/pairing stores the opaque device credential in an HttpOnly, SameSite=Strict cookie rather than script-readable local storage; HTTPS deployments also mark it Secure. The server still accepts the explicit device-token header for non-browser compatibility, but browser UI code does not read or persist that bearer. This blocks straightforward token theft by same-origin JavaScript, but XSS is still serious because a compromised same-origin script can issue authenticated actions through the browser and can read in-progress form inputs. This is device identity within the single-owner model, not a separate human-user authorization system.

### Threat-to-control tracking

| Threat | Current / next control | Remaining work |
|---|---|---|
| Arbitrary cwd / path traversal | Project ID resolves server-side; project path is revalidated at attach/use | Host protocol must keep all path resolution server-owned and symlink-aware. |
| Secret exfiltration / confused deputy | Encrypted Host vault, opaque references, paired-device-gated metadata/write/migration API, explicit user-confirmed migration of eligible file-backed providers, canonical preset endpoint and project checks before Host-side API Chat resolution, key sent only in upstream auth header, response redaction, mobile UI with no Reveal/Copy path, and no public HTTP resolve route | Migrate remaining env/custom provider credentials; extend the same server policy to Agent/Browser use; add fresh reauthentication for sensitive disclosure, audit coverage, and complete log/context redaction. A same-origin script compromise can still act with the paired-device token and read in-progress form inputs. |
| Agent privilege inheritance | Agent mode and workspace policy exist; external agent sandbox limits are documented | Separate action grants; no ambient Host/terminal/secrets inheritance; explicit escalation/approval path. |
| Resource exhaustion | Managed subagent runtime defaults to 8 active runs and 8 active fleets across direct, nested and fleet submissions (fleet work waits for capacity). | Managed run counts are logical admission limits, not process quotas; native CLI sessions and other execution paths are not covered. Add input/connection rate limits, confirmed backend termination, bounded retained history and OS-level CPU/memory/process budgets. |
| Unsafe automation / prompt injection | Event payloads are labeled untrusted; schedules preserve normal approval | Keep policy server-owned for every trigger and future Computer Use action. |
