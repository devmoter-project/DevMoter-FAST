# Feature Status & Implementation Grounding

このドキュメントは、[README.md](../README.md)（「What DevMoter brings together」）および [README.ja.md](../README.ja.md)（「統合する機能」）の成熟度表にある各行について、実際のサーバー実装ルート・自動テスト・未検証範囲を対応づけて記録します（Issue #536）。

> [!NOTE]
> Issue #536 起票時点の v3 表は 13 行（#498）でしたが、その後 #538 で `Qwen Code` が、続いて `リモートブラウザ / Remote browser` が追加されたため、現在の表は **15 行**です。本書では現行の 15 行すべてに加え、v2 表を維持している [README.zh-CN.md](../README.zh-CN.md)（「功能状态」、16 行）との対応も記録しています。

## 成熟度ラベルの基準と今回の見直し

- **実装済み（Shipped）**: 実際の backend 経路が存在し、かつ自動の統合/契約テスト等による裏付けがある機能。
- **実験的（Experimental）**: 実装は存在するが、追加の堅牢化、HTTP/統合テスト、または実機・実上流環境での検証が未完了な機能。
- **計画中（Planned）**: まだ提供機能として実装されていない機能。

### 今回のラベル変更

- **リモートブラウザ（Remote browser）**: 新規行として **`実験的・オプトイン・プレビューのオリジン限定`**（`Experimental; opt-in, preview origin only`）で追加しました。実 Chromium テストは CI で skip され、ARM64・Debian の Chromium パッケージ・実 Codex / OpenCode からの MCP 起動が未検証のためです。Host Protocol の `browser` は条件を満たすと `available` を返すようになりました（#11）。

- **GitHub Workspace**: `実装済み・範囲限定`（`Shipped; scope-limited` / `✅ Shipped`）→ **`実験的・範囲限定`**（`Experimental; scope-limited` / `🧪 Experimental`）へ引き下げました。
  - **理由**: `server.mjs` / `server/github.mjs` に `/api/github/*` のルートは存在するものの、自動テストは `validateRepoIdentity`・symlink/`.git` file 拒否・UI 文字列チェックのみで、`/api/github/*` の HTTP 統合テストおよび `githubStatus` / `listGithubRepos` / `listGithubBranches` / 正常系 `openGithubRepo` / `fetchGithubRepo` の自動テストが未整備です。また [docs/GITHUB_WORKSPACE_DEVICE_SMOKE.md](./GITHUB_WORKSPACE_DEVICE_SMOKE.md)（#13）でも実機 Chromebook + iPhone 受け入れゲートが未完了（`required testing, not completed testing`）と明記されています。

---

## 一覧表（現行 README / README.ja 全 15 行）

| # | 機能（README.ja / README） | 成熟度 | 根拠となる API ルート | 主な実装ファイル | 主なテストファイル | 未検証範囲（主なギャップ） |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [Agent Workspace](#1-agent-workspace) | 実装済み・上流依存 (`Shipped; upstream-dependent`) | `/api/opencode/*`, `/api/codex/*`, `/api/health` | `server.mjs`, `server/opencode-api.mjs`, `server/opencode-adapter.mjs`, `server/codex-bridge.mjs` | `tests/opencode-adapter-routes.integration.test.mjs`, `tests/backend-integration.test.mjs`, `tests/codex-bridge.test.mjs` ほか | 実 OpenCode / 実 Codex CLI との実通信、上流バージョン差分、実 iOS/Chromebook 挙動 |
| 2 | [Projects](#2-projects) | 実装済み (`Shipped`) | `/api/projects`, `/api/projects/:id/*` | `server.mjs`, `server/project-index.mjs`, `server/git-workspace.mjs`, `server/advanced-api.mjs` | `tests/auth-server.integration.test.mjs`, `tests/server-smoke.test.mjs`, `tests/advanced-features.test.mjs`, `tests/project-index.test.mjs` ほか | `DELETE /api/projects/:id`・`/docs`・`/git/*` の HTTP 統合テスト、実機モバイルでの操作 |
| 3 | [GitHub Workspace](#3-github-workspace) | **実験的・範囲限定** (`Experimental; scope-limited`) | `/api/github/status`, `/api/github/repos`, `/api/github/repos/:owner/:repo/branches`, `/api/github/open`, `/api/github/fetch` | `server.mjs`, `server/github.mjs`, `src/codex.ts` | `tests/github.test.mjs`, `tests/github-managed-path.test.mjs`, `tests/github-picker-regression.test.mjs` | `/api/github/*` の HTTP 統合テスト、正常系 `gh`/`git` テスト、Chromebook + iPhone 実機検証（#13） |
| 4 | [Tools AI](#4-tools-ai) | 実験的 (`Experimental`) | `/api/tools-ai/*` | `server.mjs`, `server/tools-ai/*.mjs`, `src/tools-ai.ts` | `tests/tools-ai-catalog.test.mjs`, `tests/tools-ai-planner.test.mjs`, `tests/tools-ai-runtime.test.mjs`, `tests/tools-ai-server.integration.test.mjs`, `tests/tools-ai-ui.test.mjs`, `tests/tools-ai-unavailable-fails.test.mjs` | 実外部 LLM プロバイダ品質、実 iOS Safari キーボード/safe-area、v2 書き込み系操作 |
| 5 | [Reviewed Changes](#5-reviewed-changes) | 実験的 (`Experimental`) | `/api/workflow/projects/:projectId/*` | `server.mjs`, `server/task-workflow.mjs`, `src/workflow.ts` | `tests/task-workflow.test.mjs`, `tests/review-overlay-ui.test.mjs`, `e2e/unified-workspace-tabs.test.mjs` | `/api/workflow/*` の実 HTTP サーバー統合テスト、実 GitHub PR/Issue (`gh`)・`git push`、実機レビュー操作 |
| 6 | [Session Control](#6-session-control) | 実験的 (`Experimental`) | `/api/session-control/*`, `/api/agent-runs*`, `/api/agent-fleets*`, `/api/workspace-control/*`, `/api/codex/rpc`（`thread/fork`） | `server.mjs`, `server/session-control.mjs`, `server/agent-run-service.mjs`, `server/agent-run-api.mjs`, `server/workspace-control.mjs`, `src/session-control.ts`, `src/session-search-query.mjs` | `tests/session-control-reliability.test.mjs`, `tests/session-control-security.test.mjs`, `tests/session-control-ui-contract.test.mjs`, `tests/session-search-query.test.mjs`, `tests/agent-run-api.test.mjs`, `tests/agent-run-service.test.mjs` ほか | `/api/session-control/checkpoints`・`ownership`・`events` の HTTP 統合テスト、実エージェント再起動復旧 |
| 7 | [Terminal](#7-terminal) | 実験的 (`Experimental`) | `/api/terminal/sessions*`, WebSocket `/api/terminal/sessions/:id/socket` | `server.mjs`, `server/terminal.mjs`, `server/terminal-websocket.mjs`, `server/terminal-session-store.mjs` | `tests/terminal-auth.test.mjs`, `tests/terminal-persistence.test.mjs`, `tests/terminal-sessions-security.test.mjs`, `tests/terminal-websocket.integration.test.mjs`, `tests/terminal-gate-flow.test.mjs` ほか | 実 `tmux` + `systemd` 再起動跨ぎ（`KillMode=control-group`）、macOS/Windows/WSL 実機、モバイル実端末入力 |
| 8 | [API Chat / Routing](#8-api-chat--routing) | 実験的 (`Experimental`) | `/api/llm/*`, `/api/advanced/models*`, `/api/advanced/providers` | `server.mjs`, `server/multi-api.mjs`, `server/multi-api-attachments.mjs`, `server/advanced-api.mjs`, `server/advanced-features.mjs`, `src/api-chat.ts`, `src/model-routing.mjs` | `tests/multi-api.test.mjs`, `tests/multi-api-v3-integration.test.mjs`, `tests/multi-api-vault-integration.test.mjs`, `tests/api-chat-conversations.test.mjs`, `tests/model-routing.test.mjs`, `tests/advanced-features.test.mjs` ほか | 実外部プロバイダ API との疎通・障害時フェイルオーバー、実機添付・UI 検証 |
| 9 | [Qwen Code](#9-qwen-code) | 実験的・ローカルに Qwen Code CLI が必要 (`Experimental; requires a locally installed Qwen Code CLI`) | `/api/qwen/chat`, `/api/qwen/models`, `/api/qwen/providers`, `/api/qwen/chat/cancel`, `/api/integrations/qwen/launch`, `/api/integrations/status` | `server.mjs`, `server/qwen-chat.mjs`, `server/qwen-models.mjs`, `server/qwen-code-providers.mjs`, `server/integrations.mjs`, `src/feature-flags.mjs`, `src/qwen-chat.ts`, `src/qwen-model-picker.ts` | `tests/qwen-chat.test.mjs`, `tests/qwen-models.test.mjs`, `tests/qwen-chat-ui.test.mjs`, `tests/qwen-ui-gate.test.mjs`, `tests/integrations-ui.test.mjs`, `tests/integration-launch-contracts.test.mjs` | 既定では UI 非公開（`src/feature-flags.mjs` の `QWEN_UI_ENABLED = false`）、実 `qwen` CLI バイナリ実行、各種 Qwen Code バージョン・プロバイダ互換性、`/api/qwen/*` の実 HTTP サーバー統合テスト |
| 10 | [Developer Workflows](#10-developer-workflows) | 機能ごとに異なる (`Mixed; see docs`) | `/api/dev/*`, `/api/agent-runs*`, `/api/agent-fleets*` | `server.mjs`, `server/dev-workflows.mjs`, `server/acp-adapter.mjs`, `server/agent-run-service.mjs`, `server/agent-run-api.mjs`, `src/dev-workflows-ui.ts` | `tests/dev-workflows.test.mjs`, `tests/developer-workflow-hardening.test.mjs`, `tests/acp-adapter.test.mjs`, `tests/agent-run-api.test.mjs`, `tests/agent-run-service.test.mjs`, `tests/sheet-theme-frame.test.mjs` | `/api/dev/*` の HTTP 統合テスト、`verify`/`repair`/`review`/`ciStatus`/`probeAcp`/`testMcpServer`/`sessionContext` の自動テスト、実 ACP エージェント・実 GitHub PR コメント |
| 11 | [Host Protocol](#11-host-protocol) | v1 探索契約・Adapter ごとに差あり (`v1 discovery contract; adapters vary`) | `GET /api/host` | `server.mjs`, `server/host/protocol.mjs`, `server/host/adapters.mjs` | `tests/host-protocol.test.mjs`, `tests/auth-server.integration.test.mjs`, `tests/mission-control.test.mjs` | 実 macOS / 実 Windows+WSL ホスト、`processes` / `services` / `ports`（`server.mjs` 上は `not_implemented`）。`browser` はオプトイン・Chromium・bubblewrap が揃ったときのみ `available` |
| 12 | [Automation / Integrations](#12-automation--integrations) | 実験的 (`Experimental`) | `/api/control/*`, `/api/automation/*`, `/api/projects/:id/context*`, `/api/user-automation*`, `/api/integrations/*`, `/api/cli`, `/api/advanced/browser*`, `/api/advanced/sandbox`, `/api/advanced/grants*` | `server.mjs`, `server/control-plane.mjs`, `server/automation-api.mjs`, `server/context-references.mjs`, `server/user-automation.mjs`, `server/integrations.mjs`, `server/cli-launch.mjs`, `server/advanced-api.mjs`, `server/browser-tool.mjs` | `tests/control-plane-v3.test.mjs`, `tests/remote-auth-boundary.test.mjs`, `tests/remote-automation-security.test.mjs`, `tests/automation-api-v3.test.mjs`, `tests/context-references-v3.test.mjs`, `tests/user-automation.test.mjs`, `tests/integration-launch-210.test.mjs`, `tests/integration-launch-contracts.test.mjs`, `tests/integrations-security.test.mjs`, `tests/auth-server.integration.test.mjs` ほか | `POST /api/control/events/github` を含む `/api/control/*`・`/api/projects/:id/context*`・`/api/user-automation*` の HTTP 統合テスト、実 Chromebook/Crostini 上での Antigravity 起動（#210）、実 GitHub Webhook・マルチホスト環境 |
| 13 | [Web / PWA](#13-web--pwa) | 実装済み (`Shipped`) | 静的/公開パス（`/manifest.webmanifest`, `/sw.js`, `/icon-*.png`, `/apple-touch-icon.png`, `/login.html`, `/login.js`）, `GET /api/health` | `server.mjs`, `index.html`, `public/manifest.webmanifest`, `public/sw.js`, `public/login.html`, `src/main.ts`, `src/app-shell.ts`, `src/home.ts` | `tests/pwa-backend.integration.test.mjs`, `tests/pwa-public-assets.test.mjs`, `tests/index-html-pwa-meta.test.mjs`, `tests/service-worker-cache-lifecycle.test.mjs`, `tests/security-headers.test.mjs`, `tests/login-assets-no-build.test.mjs`, `e2e/codex-layout.test.mjs`, `e2e/unified-workspace-tabs.test.mjs` ほか | 実 iPhone Safari PWA インストール、iOS ソフトウェアキーボード・safe-area、実端末オフライン復帰（[RELEASE_SMOKE.md](../RELEASE_SMOKE.md)） |
| 14 | [iOS Client](#14-ios-client) | 実験的・実機検証が必要 (`Experimental; device validation required`) | `/api/mobile-login/*`, `/api/opencode/*`, `/api/agent-runs/*`, `/api/health`, `/api/projects*`（files / preview / file）, `/api/terminal/sessions*`（socket-ticket / WebSocket / input）（ネイティブ SwiftUI クライアントが JSON API を直接利用。WebView なし） | `ios/DevMoter/*.swift`, `ios/project.yml`, `.github/workflows/ios-altstore.yml` | `tests/mobile-login.test.mjs`（サーバー側ペアリング）。iOS 側は `.github/workflows/ios-altstore.yml` の macOS IPA ビルドのみ | iPhone 実機での署名・インストール、QR ペアリング、Keychain Cookie、ローカル通知/バックグラウンド更新、Liquid Glass（iOS 26） |
| 15 | [リモートブラウザ / Remote browser](#15-リモートブラウザ--remote-browser) | 実験的・オプトイン・プレビューのオリジン限定 (`Experimental; opt-in, preview origin only`) | `/api/browser`, `/api/browser/sessions*`, `/api/browser/agent-tokens*`, `/api/browser/agent*`, WebSocket `/api/browser/sessions/:id/socket` | `server/browser-session.mjs`, `server/browser-cdp.mjs`, `server/browser-api.mjs`, `server/browser-websocket.mjs`, `server/browser-agent.mjs`, `cli/browser-mcp.mjs`, `src/remote-browser.ts` | `tests/browser-session.test.mjs`, `tests/browser-cdp.test.mjs`, `tests/browser-api.integration.test.mjs`, `tests/browser-websocket.test.mjs`, `tests/browser-mcp.test.mjs`, `tests/remote-browser-ui.test.mjs`, `tests/browser-host-capability.test.mjs`, `tests/browser-session.chromium.test.mjs`, `e2e/remote-browser.test.mjs` | CI では実 Chromium テストが skip、ARM64・Debian Chromium・実 Codex / OpenCode からの MCP 起動・実機スマホ未検証 |

---

## 各行の詳細根拠

### 1. Agent Workspace

- **成熟度**: 実装済み・上流依存（`Shipped; upstream-dependent`）
- **根拠となる API ルート**:
  - OpenCode（`server.mjs`, `server/opencode-api.mjs`, `server/opencode-adapter.mjs`, `server/agent-mode-policy.mjs`）:
    - `GET /api/health`
    - `GET /api/opencode/pocket/providers`
    - `GET /api/opencode/event`
    - `GET /api/opencode/session/active`
    - `POST /api/opencode/session/:id/prompt`, `GET /api/opencode/session/:id/context`, `POST /api/opencode/session/:id/interrupt`
    - `GET /api/opencode/session/:id/permission`, `POST /api/opencode/session/:id/permission/:rid/reply`
    - `GET /api/opencode/session/:id/question`, `POST /api/opencode/session/:id/question/:rid/reply`, `POST /api/opencode/session/:id/question/:rid/reject`
    - `/api/opencode/*`（`buildOpenCodeUpstreamTarget` による許可パスプロキシ）
  - Codex（`server.mjs`, `server/codex-bridge.mjs`, `server/security-helpers.mjs`）:
    - `GET /api/codex/health`
    - `POST /api/codex/rpc`（`CODEX_RPC_ALLOWLIST`: `thread/list`, `thread/read`, `thread/start`, `thread/resume`, `thread/fork`, `thread/loaded/list`, `thread/settings/update`, `turn/start`, `turn/steer`, `turn/interrupt`, `model/list`, `account/rateLimits/read`, `plugin/list`, `plugin/installed`, `mcpServerStatus/list`, `skills/list`）
    - `POST /api/codex/approval`
    - `POST /api/codex/upload`
    - `GET /api/codex/events`
  - 添付・補助（`server/advanced-api.mjs`, `server/upload-registry.mjs`, `server/attachments.mjs`）:
    - `GET /api/attachments/capabilities`, `POST /api/attachments/negotiate`, `POST /api/attachments/url/preview`, `POST /api/attachments/url/fetch`
- **対応するテストファイル**:
  - サーバー統合・プロキシ・アダプタ: `tests/opencode-adapter-routes.integration.test.mjs`, `tests/backend-integration.test.mjs`, `tests/pwa-backend.integration.test.mjs`, `tests/auth-server.integration.test.mjs`, `tests/opencode-adapter.test.mjs`, `tests/opencode-api-client.test.mjs`, `tests/opencode-proxy-ssrf.test.mjs`, `tests/opencode-proxy-disconnect.test.mjs`, `tests/agent-mode-policy.test.mjs`, `tests/codex-bridge.test.mjs`, `tests/upload-registry-v3.test.mjs`, `tests/attachments.test.mjs`, `tests/security/codex-usage-rpc.test.mjs`
  - UI / E2E: `tests/opencode-events.test.mjs`, `tests/opencode-provider-catalog.test.mjs`, `tests/opencode-markdown.test.mjs`, `tests/opencode-session-list.test.mjs`, `tests/opencode-session-title.test.mjs`, `tests/opencode-turn-state.test.mjs`, `tests/opencode-overlays.test.mjs`, `tests/opencode-history-sidebar.test.mjs`, `tests/opencode-free-view.test.mjs`, `tests/opencode-model-label.test.mjs`, `tests/codex-not-installed.test.mjs`, `tests/codex-send-failure-ui.test.mjs`, `tests/codex-model-catalog.test.mjs`, `tests/codex-reasoning-contract.test.mjs`, `tests/codex-plugin-metadata.test.mjs`, `tests/codex-thread-history.test.mjs`, `tests/codex-thread-list.test.mjs`, `tests/codex-send-error.test.mjs`, `tests/codex-markdown-ownership.test.mjs`, `tests/codex-layout-a11y.test.mjs`, `e2e/codex-layout.test.mjs`, `e2e/unified-workspace-tabs.test.mjs`
- **未検証範囲**:
  - テストはモック OpenCode HTTP サーバー（`tests/fixtures/opencode/*.json` 等）と偽 Codex stdio スクリプトを使用しており、実 OpenCode サーバーや実 `codex app-server` CLI バイナリに対する互換性は自動テスト外です。
  - 実機 Chromebook / iPhone 上でのストリーミング・承認・画像添付・障害復旧は [RELEASE_SMOKE.md](../RELEASE_SMOKE.md) による手動確認が必要です。

### 2. Projects

- **成熟度**: 実装済み（`Shipped`）
- **根拠となる API ルート**:
  - プロジェクト登録・削除・Markdown（`server.mjs`）:
    - `GET /api/projects`, `POST /api/projects`, `DELETE /api/projects/:id`
    - `GET /api/projects/:id/docs`, `GET /api/projects/:id/file`, `PUT /api/projects/:id/file`
  - Git 状態・差分・インデックス・プレビュー（`server.mjs`, `server/git-workspace.mjs`, `server/project-index.mjs`, `server/advanced-api.mjs`）:
    - `GET /api/projects/:id/git/status`, `GET /api/projects/:id/git/files`, `GET /api/projects/:id/git/diff`
    - `GET /api/projects/:id/index/status`, `GET /api/projects/:id/index/search`, `POST /api/projects/:id/index/rebuild`, `DELETE /api/projects/:id/index`, `GET /api/projects/:id/map`
    - `GET /api/projects/:id/files`, `GET /api/projects/:id/preview`, `GET /api/projects/:id/artifacts`, `GET /api/projects/:id/web-preview`
- **対応するテストファイル**:
  - サーバー統合・セキュリティ: `tests/auth-server.integration.test.mjs`, `tests/server-smoke.test.mjs`, `tests/backend-integration.test.mjs`, `tests/tools-ai-server.integration.test.mjs`, `tests/security.test.mjs`, `tests/safe-file.test.mjs`
  - API / コンポーネント / UI: `tests/advanced-features.test.mjs`, `tests/advanced-navigation-ui.test.mjs`, `tests/project-index.test.mjs`, `tests/project-labels.test.mjs`, `tests/git-workspace.test.mjs`, `tests/git-diff-accessibility-ui.test.mjs`, `tests/tool-center-projects.test.mjs`
- **未検証範囲**:
  - `DELETE /api/projects/:id`、`GET /api/projects/:id/docs`、`GET /api/projects/:id/git/*` を `server.mjs` 経由で叩く HTTP 統合テストは存在しません（`server/git-workspace.mjs` 単体テストおよび UI モックで検証）。
  - 実機端末上でのプロジェクト切替・ファイル閲覧は [RELEASE_SMOKE.md](../RELEASE_SMOKE.md) に委ねられています。

### 3. GitHub Workspace

- **成熟度**: **実験的・範囲限定**（`Experimental; scope-limited`） ※今回 `実装済み・範囲限定` から引き下げ
- **根拠となる API ルート**:
  - `server.mjs` / `server/github.mjs`:
    - `GET /api/github/status`
    - `GET /api/github/repos`
    - `GET /api/github/repos/:owner/:repo/branches`
    - `POST /api/github/open`
    - `POST /api/github/fetch`
  - （タスク連携の PR/Issue 操作は別途 `server/task-workflow.mjs` の `/api/workflow/projects/:projectId/github/(tasks|issue|pr)` が担当）
- **対応するテストファイル**:
  - `tests/github.test.mjs`（`validateRepoIdentity` の入力検証のみ）
  - `tests/github-managed-path.test.mjs`（`openGithubRepo` / `fetchGithubRepo` における symlink および非ディレクトリ `.git` の拒否のみ）
  - `tests/github-picker-regression.test.mjs`（`src/codex.ts` の静的正規表現チェックのみ）
- **未検証範囲**:
  - `/api/github/status`・`/api/github/repos`・`/api/github/repos/:owner/:repo/branches`・`/api/github/open`・`/api/github/fetch` の HTTP サーバー統合テストは **根拠なし**（自動テストが存在しません）。
  - `githubStatus`、`listGithubRepos`、`listGithubBranches` および正常系の `openGithubRepo` / `fetchGithubRepo`（クローン・ブランチ切替・fetch）を実行する単体テストも存在しません。
  - 実 `gh` CLI 認証環境および Chromebook + iPhone 実機検証（[docs/GITHUB_WORKSPACE_DEVICE_SMOKE.md](./GITHUB_WORKSPACE_DEVICE_SMOKE.md) の GH-01〜GH-10、Issue #13）が未完了です。

### 4. Tools AI

- **成熟度**: 実験的（`Experimental`）
- **根拠となる API ルート**:
  - `server.mjs` / `server/tools-ai/*.mjs`:
    - `GET /api/tools-ai/context`
    - `POST /api/tools-ai/runs`
    - `GET /api/tools-ai/runs/:runId`
    - `POST /api/tools-ai/runs/:runId/stop`
    - `GET /api/tools-ai/requests/:requestId`
- **対応するテストファイル**:
  - `tests/tools-ai-catalog.test.mjs`, `tests/tools-ai-planner.test.mjs`, `tests/tools-ai-runtime.test.mjs`, `tests/tools-ai-server.integration.test.mjs`, `tests/tools-ai-ui.test.mjs`, `tests/tools-ai-unavailable-fails.test.mjs`, `tests/tools-navigation.test.mjs`, `e2e/unified-workspace-tabs.test.mjs`
- **未検証範囲**:
  - テストはモック/フィクスチャの API Chat プロバイダを使用しており、実外部モデルの計画品質や実通信挙動は未検証です（[docs/tools-ai-v1.md](./tools-ai-v1.md)）。
  - 実 iOS Safari でのソフトウェアキーボード・safe-area 表示、および v1 スコープ外の編集・実行系操作（v1 は読み取り専用 5 操作のみ）は未実装・未検証です。

### 5. Reviewed Changes

- **成熟度**: 実験的（`Experimental`）
- **根拠となる API ルート**:
  - `server.mjs` / `server/task-workflow.mjs`:
    - `GET /api/workflow/projects/:projectId/diff`
    - `GET /api/workflow/projects/:projectId/file`
    - `GET /api/workflow/projects/:projectId/changes`, `POST /api/workflow/projects/:projectId/changes`
    - `PATCH /api/workflow/projects/:projectId/changes/:changeId/review`
    - `POST /api/workflow/projects/:projectId/changes/:changeId/apply`
    - `POST /api/workflow/projects/:projectId/changes/:changeId/commit`
    - `GET /api/workflow/projects/:projectId/worktrees`, `POST /api/workflow/projects/:projectId/worktrees`, `POST /api/workflow/projects/:projectId/worktrees/:worktreeId/cleanup`
    - `GET /api/workflow/projects/:projectId/github/tasks`, `POST /api/workflow/projects/:projectId/github/issue`, `POST /api/workflow/projects/:projectId/github/pr`
- **対応するテストファイル**:
  - `tests/task-workflow.test.mjs`（一時 Git リポジトリを使った hunks・context drift・apply・commit・worktree テスト）
  - `tests/review-overlay-ui.test.mjs`, `e2e/unified-workspace-tabs.test.mjs`（モック fetch による UI/E2E 検証）
- **未検証範囲**:
  - `/api/workflow/*` を実際の `server.mjs` HTTP サーバー経由で呼び出す統合テストは存在しません（`createTaskWorkflow` 直接呼び出しおよびブラウザ側モックのみ）。
  - `issueTask`（`gh issue view`）および `pullRequest`（`git push` + `gh pr create`）の実 GitHub リモート連携、ならびにモバイル実機での hunk レビュー操作性は未検証です。

### 6. Session Control

- **成熟度**: 実験的（`Experimental`）
- **根拠となる API ルート**:
  - キュー・予算・所有権・チェックポイント・イベント（`server.mjs`, `server/session-control.mjs`）:
    - `GET /api/session-control/state`
    - `POST /api/session-control/queue`, `PATCH /api/session-control/queue/:id`, `DELETE /api/session-control/queue/:id`
    - `PUT /api/session-control/budget/:backend/:sessionId`, `DELETE /api/session-control/budget/:backend/:sessionId`, `POST /api/session-control/budget/remaining`, `POST /api/session-control/budget/inherit`
    - `POST /api/session-control/ownership`
    - `POST /api/session-control/checkpoints`, `DELETE /api/session-control/checkpoints/:id`
    - `POST /api/session-control/events`
  - バックグラウンド実行・作業空間制御・Fork（`server.mjs`, `server/agent-run-service.mjs`, `server/agent-run-api.mjs`, `server/workspace-control.mjs`）:
    - `GET /api/agent-runs`, `POST /api/agent-runs`, `GET /api/agent-runs/events`, `POST /api/agent-runs/:id/second-opinion`, `POST /api/agent-runs/:id/cancel`, `POST /api/agent-runs/:id/approval`, `POST /api/agent-fleets`, `POST /api/agent-fleets/:id/cancel`
    - `/api/workspace-control/*`（ポリシー・ロック・イベント・チェックポイント等）
    - `POST /api/codex/rpc`（`thread/fork`）
  - 履歴検索（`src/session-search-query.mjs`, `src/session-control.ts`）:
    - **根拠なし**（検索専用のサーバー API ルートはなく、取得済みセッションに対するクライアント側フィルタとして実装）
- **対応するテストファイル**:
  - `tests/session-control-reliability.test.mjs`, `tests/session-control-security.test.mjs`, `tests/session-control-ui-contract.test.mjs`, `tests/session-search-query.test.mjs`, `tests/session-tools.test.mjs`, `tests/background-replay-timeout.test.mjs`
  - `tests/agent-run-api.test.mjs`, `tests/agent-run-service.test.mjs`, `tests/agent-host-continuity.test.mjs`, `tests/workspace-control.test.mjs`, `tests/workspace-control-integration.test.mjs`, `e2e/unified-workspace-tabs.test.mjs`
- **未検証範囲**:
  - `POST /api/session-control/checkpoints`・`ownership`・`events` のサーバー統合テスト、および `server.mjs` を起動した `/api/session-control/*` の実 HTTP 統合テストは存在しません。
  - 実 OpenCode / 実 Codex プロセス障害・再起動時のハンドオフ・予算停止・再開はモック環境のみで検証されています。

### 7. Terminal

- **成熟度**: 実験的（`Experimental`）
- **根拠となる API ルート**:
  - `server.mjs`, `server/terminal.mjs`, `server/terminal-websocket.mjs`, `server/terminal-session-store.mjs`:
    - `GET /api/terminal/sessions`, `POST /api/terminal/sessions`
    - `POST /api/terminal/sessions/:id/claim`
    - `GET /api/terminal/sessions/:id`, `DELETE /api/terminal/sessions/:id`
    - `GET /api/terminal/sessions/:id/stream`
    - `POST /api/terminal/sessions/:id/input`
    - `POST /api/terminal/sessions/:id/socket-ticket`
    - WebSocket upgrade: `GET /api/terminal/sessions/:id/socket`
- **対応するテストファイル**:
  - `tests/terminal-auth.test.mjs`, `tests/terminal-persistence.test.mjs`, `tests/terminal-sessions-security.test.mjs`, `tests/terminal-websocket.integration.test.mjs`, `tests/terminal-gate-flow.test.mjs`, `tests/terminal-trusted-device-ui.test.mjs`, `tests/tool-center-terminal.test.mjs`, `tests/auth-server.integration.test.mjs`, `tests/pairing-flow.integration.test.mjs`, `tests/navigation-websocket-guard.test.mjs`
- **未検証範囲**:
  - 多くのテストは `fakePty` や偽 `tmux` ランナーを使用し、環境によっては実 `tmux` テストが skip されます（[docs/TERMINAL_SESSIONS.md](./TERMINAL_SESSIONS.md)）。
  - `systemd` ユーザーサービス再起動時の `tmux` 生存（現行 `KillMode=control-group` 制約）、macOS / Windows / WSL での動作、実モバイルブラウザのソフトウェアキーボード操作性は未検証です。

### 8. API Chat / Routing

- **成熟度**: 実験的（`Experimental`）
- **根拠となる API ルート**:
  - API Chat・添付（`server.mjs`, `server/multi-api.mjs`, `server/multi-api-attachments.mjs`）:
    - `GET /api/llm/presets`
    - `GET /api/llm/providers`, `POST /api/llm/providers`, `DELETE /api/llm/providers/:id`, `POST /api/llm/providers/:id/migrate-to-vault`
    - `POST /api/llm/test`
    - `POST /api/llm/attachments`, `DELETE /api/llm/attachments/:id`
    - `POST /api/llm/chat`
  - モデルルーティング・フェイルオーバー（`server/advanced-api.mjs`, `server/advanced-features.mjs`, `src/model-routing.mjs`）:
    - `GET /api/advanced/models`, `POST /api/advanced/models/run`, `GET /api/advanced/providers`
- **対応するテストファイル**:
  - `tests/multi-api.test.mjs`, `tests/multi-api-v3-integration.test.mjs`, `tests/multi-api-vault-integration.test.mjs`, `tests/api-chat-conversations.test.mjs`, `tests/api-chat-overlays.test.mjs`, `tests/api-attachment.test.mjs`, `tests/api-model-label.test.mjs`, `tests/model-routing.test.mjs`, `tests/advanced-features.test.mjs`, `tests/advanced-navigation-ui.test.mjs`
- **未検証範囲**:
  - テストは `fetch` モックによる検証であり、実外部プロバイダ（OpenAI, Gemini, Anthropic, OpenRouter, DeepSeek, Ollama 等）に対する疎通・画像添付互換性・障害時フェイルオーバーの挙動は実環境未検証です。

### 9. Qwen Code

- **成熟度**: 実験的・ローカルに Qwen Code CLI が必要（`Experimental; requires a locally installed Qwen Code CLI`）
- **根拠となる API ルート**:
  - `server.mjs`, `server/qwen-chat.mjs`, `server/qwen-models.mjs`, `server/qwen-code-providers.mjs`, `server/integrations.mjs`:
    - `POST /api/qwen/chat`
    - `GET /api/qwen/models`
    - `POST /api/qwen/providers`
    - `POST /api/qwen/chat/cancel`
    - `POST /api/integrations/qwen/launch`, `POST /api/integrations/status`
- **UI ゲート（既定状態）**:
  - `src/feature-flags.mjs` の `QWEN_UI_ENABLED = false` により、Qwen Code の UI サーフェスは既定で無効化されています（有効化しない限り、`src/unified-workspace-nav.ts`・`src/app-shell.ts` の AI セレクター、`src/surface-navigation.mjs`・`src/main.ts` のナビゲーション、および `src/integrations.ts` の Local Integrations UI から非表示となります）。
- **対応するテストファイル**:
  - `tests/qwen-chat.test.mjs`, `tests/qwen-models.test.mjs`, `tests/qwen-chat-ui.test.mjs`, `tests/qwen-ui-gate.test.mjs`, `tests/integrations-ui.test.mjs`, `tests/integration-launch-contracts.test.mjs`, `tests/integration-launch-210.test.mjs`
- **未検証範囲**:
  - **既定 UI 非公開（UI ゲート）**: 上記のとおり `src/feature-flags.mjs` で `QWEN_UI_ENABLED = false` が設定されているため、通常の既定 UI からは AI セレクター・ナビゲーション・Local Integrations UI のいずれからも Qwen Code を選択・起動できません。
  - テストは偽ストリームランナー・一時ディレクトリ上の `.qwen/settings.json`・UI モック `fetch` による検証であり、`server.mjs` HTTP サーバーを起動して `/api/qwen/*` を叩く統合テストはありません。
  - ローカルにインストールされた実際の `qwen` CLI 各バージョンおよび各プロバイダ設定でのチャット・再開（`--resume`）・端末起動（「PCで開く」）は実環境未検証です。

### 10. Developer Workflows

- **成熟度**: 機能ごとに異なる（`Mixed; see docs`）
- **根拠となる API ルート**:
  - `server.mjs`, `server/dev-workflows.mjs`, `server/acp-adapter.mjs`:
    - `GET /api/dev/settings`, `PUT /api/dev/settings`
    - `GET /api/dev/session-context`（Skills / Rules 解決）
    - `GET /api/dev/capabilities`（ネイティブ Adapter + 任意 ACP 折衝、Extension 承認状態）
    - `POST /api/dev/extension/approve`
    - `POST /api/dev/review`, `POST /api/dev/review/comment`
    - `POST /api/dev/ci`
    - `POST /api/dev/verify`, `POST /api/dev/repair`
    - `POST /api/dev/acp/probe`
    - `POST /api/dev/mcp/test`, `POST /api/dev/mcp`, `PUT /api/dev/mcp/enabled`, `DELETE /api/dev/mcp`
  - 関連する Subagent / Agent Run 実行基盤（`server.mjs`, `server/agent-run-service.mjs`, `server/agent-run-api.mjs`）:
    - `GET /api/agent-runs`, `POST /api/agent-runs`, `GET /api/agent-runs/events`, `POST /api/agent-runs/:id/second-opinion`, `POST /api/agent-runs/:id/cancel`, `POST /api/agent-runs/:id/approval`, `POST /api/agent-fleets`, `POST /api/agent-fleets/:id/cancel`
- **対応するテストファイル**:
  - `tests/dev-workflows.test.mjs`（`validateExtensionManifest`, `normalizeDevWorkflowSettings`, `maskSecrets`, `structureMcpResult`, `negotiateAdapter`, `getSettings`/`updateSettings`, `capabilities`, `approveExtension`, symlink 拒否）
  - `tests/developer-workflow-hardening.test.mjs`, `tests/acp-adapter.test.mjs`, `tests/agent-run-api.test.mjs`, `tests/agent-run-service.test.mjs`, `tests/agent-host-continuity.test.mjs`, `tests/subagent-runtime.test.mjs`, `tests/sheet-theme-frame.test.mjs`, `tests/ui-audit-regressions.test.mjs`
- **未検証範囲**:
  - `/api/dev/*` 全ルートに対する実 HTTP サーバー統合テストはありません。
  - `sessionContext`（Skills/Rules マージ）、`review`、`postReviewComment`、`ciStatus`、`runVerification`、`repair`、`probeAcp`、`testMcpServer`、`saveMcpServer` は単体/統合テストで直接呼び出されていません。
  - 実 ACP エージェント、実 GitHub PR コメント投稿・CI 取得（`gh`）、実 Codex レビュー/修復ターンは未検証です。また `devmoter.extension.json` はマニフェスト検証・承認管理のみで、拡張コードの実行ランタイムは実装されていません（[docs/developer-workflows.md](./developer-workflows.md)）。

### 11. Host Protocol

- **成熟度**: v1 探索契約・Adapter ごとに差あり（`v1 discovery contract; adapters vary`）
- **根拠となる API ルート**:
  - `server.mjs`, `server/host/protocol.mjs`, `server/host/adapters.mjs`:
    - `GET /api/host`
- **対応するテストファイル**:
  - `tests/host-protocol.test.mjs`
  - `tests/auth-server.integration.test.mjs`（`GET /api/host` の認証境界と応答検証）
  - `tests/mission-control.test.mjs`
- **未検証範囲**:
  - Linux 以外の OS アダプタ（`MacOSHost` は全機能 `macos_adapter_not_implemented`、`WindowsWSLHost` は WSL 外で `wsl_engine_not_connected`、WSL 内では `terminal` の既定が `wsl_terminal_not_implemented`）は CI の Linux 環境上で実機検証されていません。
  - `server.mjs` の `hostRuntime` 登録では `processes`・`services`・`ports` の 3 機能群が `unavailable`（`not_implemented`）として返ります。`browser` は起動時に `remoteBrowserHostCapability`（`server/browser-session.mjs`）で判定し、`DEVMOTER_BROWSER_AUTOMATION=1`・Chromium/Chrome・bubblewrap が揃えば `available`、そうでなければ `browser_automation_disabled` / `browser_binary_not_found` / `sandbox_disabled` / `sandbox_unavailable` を返します（`tests/browser-host-capability.test.mjs`、[docs/HOST_PROTOCOL.md](./HOST_PROTOCOL.md)）。判定はサーバー起動時の 1 回だけです。

### 12. Automation / Integrations

- **成熟度**: 実験的（`Experimental`）
- **Command hooks**: fail closed without bubblewrap and a registered project boundary,
  including events without `projectId`. `DEVMOTER_ALLOW_UNSANDBOXED_HOOKS=1` explicitly
  permits unsandboxed execution unless `DEVMOTER_SANDBOX=required`. Decisions and results
  are recorded in `~/.config/opencode-pocket/hook-audit.jsonl`; see
  [command lifecycle hooks](./BROWSER_AUTOMATION_SANDBOX.md#command-lifecycle-hooks).
- **根拠となる API ルート**:
  - Control Plane（`server.mjs`, `server/control-plane.mjs`）:
    - `GET /api/control/hosts`, `GET /api/control/hosts/status`, `POST /api/control/hosts`, `DELETE /api/control/hosts/:id`
    - `GET /api/control/schedules`, `POST /api/control/schedules`, `PATCH /api/control/schedules/:id`, `DELETE /api/control/schedules/:id`, `POST /api/control/schedules/preview` (read-only: validates and returns target, upcoming run times and approval policy; saves and runs nothing)
    - `GET /api/control/triggers`, `POST /api/control/triggers`, `DELETE /api/control/triggers/:id`
    - `GET /api/control/runs[?result=success|failed|running]` (failed runs carry a server-redacted `failureReason`, `null` when none was recorded), `POST /api/control/runs/:id/retry` (failed schedule/trigger runs only; requires `{ "confirm": true }`, never automatic), `POST /api/control/autopilot`, `POST /api/control/autopilot/:id/(pause|resume|cancel)`
    - `POST /api/control/events/github`（GitHub Webhook HMAC 受信）
  - Automation API v1（`server/automation-api.mjs`, `server/context-references.mjs`）:
    - `GET /api/automation/projects`, `GET /api/automation/open`, `GET /api/automation/sessions`, `POST /api/automation/tasks`, `GET /api/projects/:id/context`, `POST /api/projects/:id/context/resolve`
  - User Automation（`server.mjs`, `server/user-automation.mjs`）:
    - `GET /api/user-automation`, `PUT /api/user-automation`, `GET /api/user-automation/slash`, `POST /api/user-automation/slash/resolve`, `GET /api/user-automation/recipes`, `POST /api/user-automation/recipes/:id/run`, `GET /api/user-automation/runs/:id`, `POST /api/user-automation/runs/:id/cancel`
  - ローカル連携・CLI・ブラウザサンドボックス（`server.mjs`, `server/integrations.mjs`, `server/cli-launch.mjs`, `server/advanced-api.mjs`, `server/browser-tool.mjs`）:
    - `POST /api/integrations/status`, `POST /api/integrations/(antigravity|claude|qwen)/launch`, `POST /api/integrations/antigravity/remote/(start|stop)`, `GET /api/cli`
    - `GET /api/advanced/sandbox`, `GET /api/advanced/browser`, `POST /api/advanced/browser/(start|inspect|stop)`, `GET /api/advanced/grants`, `POST /api/advanced/grants`, `DELETE /api/advanced/grants/:id`
- **対応するテストファイル**:
  - `tests/control-plane-v3.test.mjs`, `tests/remote-auth-boundary.test.mjs`, `tests/remote-automation-security.test.mjs`, `tests/automation-api-v3.test.mjs`, `tests/automation-client-v3.test.mjs`, `tests/automation-routing-v3.test.mjs`, `tests/automation-ui-regression.test.mjs`, `tests/context-references-v3.test.mjs`, `tests/context-attachments-v3.test.mjs`, `tests/user-automation.test.mjs`
  - `tests/integration-launch-210.test.mjs`, `tests/integration-launch-contracts.test.mjs`, `tests/integrations-security.test.mjs`, `tests/integrations-ui.test.mjs`, `tests/cli-launch.test.mjs`, `tests/browser-tool.test.mjs`, `tests/auth-server.integration.test.mjs`, `tests/codex-not-installed.test.mjs`
- **未検証範囲**:
  - `POST /api/control/events/github`（GitHub Webhook）を含む `/api/control/*`、`/api/projects/:id/context*` の HTTP サーバー統合テストは存在しません（`tests/control-plane-v3.test.mjs` は `ControlPlane.dispatchEvent(...)` 等のインプロセス単体テスト、`tests/remote-auth-boundary.test.mjs`・`tests/remote-automation-security.test.mjs` は `server.mjs` の静的文字列チェックのみ）。`/api/user-automation*` は、破損した監査行があっても `GET /api/user-automation` が成功するケースのみ HTTP 統合テストで検証しています。
  - 実 Chromebook/Crostini 環境での Antigravity 起動（#210）、実 Claude Code / Antigravity リモート連携、実 GitHub Webhook 配信、複数ホスト間の実Tailscale通信は未検証です。

### 13. Web / PWA

- **成熟度**: 実装済み（`Shipped`）
- **根拠となる API ルート**:
  - `server.mjs` / `public/` / `index.html` / `src/`:
    - 認証不要公開アセット（`PUBLIC_STATIC_PATHS`）: `GET/HEAD /manifest.webmanifest`, `/icon-192.png`, `/icon-512.png`, `/icon-maskable-512.png`, `/apple-touch-icon.png`, `/sw.js`
    - ログイン画面アセット（`LOGIN_ASSETS`）: `GET/HEAD /login.html`, `/login.js`
    - アプリシェル配信・ヘルス: `serveStatic`, `GET /api/health`
    - 端末・Push・診断補助（`server/system-features.mjs`）: `/api/system/diagnostics`, `/api/devices*`, `/api/pairings*`, `/api/push/*`
- **対応するテストファイル**:
  - `tests/pwa-backend.integration.test.mjs`, `tests/pwa-public-assets.test.mjs`, `tests/index-html-pwa-meta.test.mjs`, `tests/service-worker-cache-lifecycle.test.mjs`, `tests/security-headers.test.mjs`, `tests/login-assets-no-build.test.mjs`, `tests/login-ui.test.mjs`
  - `tests/mobile-overflow-css.test.mjs`, `tests/unified-ui-default.test.mjs`, `tests/unified-workspace-nav.test.mjs`, `tests/unified-workspace-chat.test.mjs`, `tests/unified-feature-shell.test.mjs`, `tests/pairing-flow.integration.test.mjs`, `tests/push-readiness.test.mjs`, `tests/wake-lock.test.mjs`
  - `e2e/codex-layout.test.mjs`, `e2e/unified-workspace-tabs.test.mjs`, `scripts/test-opencode-navigation.mjs`
- **未検証範囲**:
  - CI のブラウザ検証はデスクトップ環境上の Playwright WebKit / JSDOM であり、実 iPhone Safari（「ホーム画面に追加」、ソフトウェアキーボード、safe-area、バックグラウンド復帰後の再接続）および実 Chromebook/Android でのインストール動作は [RELEASE_SMOKE.md](../RELEASE_SMOKE.md) による手動検証が必要です。

### 14. iOS Client

- **成熟度**: 実験的・実機検証が必要（`Experimental; device validation required`）
- **根拠となる API ルート**:
  - ネイティブ SwiftUI クライアント（WebView なし）が既存サーバーの JSON API を直接利用します: `/api/mobile-login/begin|redeem`（QR ペアリング）、`/api/opencode/session*`（一覧・作成・context・prompt・interrupt・permission）、`/api/agent-runs*`（一覧・承認・停止）、`/api/health`、`/api/projects`、`/api/projects/<id>/files|preview|file`（ファイル閲覧・Markdown 保存）、`/api/terminal/sessions*`（PTY を WebSocket `devmoter-terminal.v1` で表示・入力、`after` で再接続再開）。iOS 側の追加機能: コマンド用キーボードバー、TextKit/Metal（`drawingGroup`）ターミナル描画、vim/top などの全画面アプリ用 VT エミュレーション（SwiftTerm、代替画面で自動切替）、コードビュー/エディタ、SQLite 応答キャッシュによるオフライン閲覧、ブロック Markdown、Vision OCR、セッション切り替えスワイプ、ProMotion 120Hz。Node.js / OpenCode / ブラウザエンジンは PC 側に残り、iPhone では動きません。
- **対応するテストファイル**:
  - サーバー側ペアリングは `tests/mobile-login.test.mjs`。iOS 側の自動テストはなく、`.github/workflows/ios-altstore.yml` の `xcodegen` / `xcodebuild` と未署名 IPA 生成（`main` では `ios-latest` リリースへ `DevMoter.ipa` を公開）のみ。
- **実装ファイル**:
  - `ios/DevMoter/*.swift`, `ios/project.yml`, `.github/workflows/ios-altstore.yml`
- **未検証範囲**:
  - 実 iPhone での署名・インストール、QR ペアリング、プロファイルごとの Keychain Cookie、ローカル通知とバックグラウンド更新（iOS 任せのタイミング）、ハプティクス、iOS 26 の Liquid Glass 表示、ネイティブターミナル（Trusted Device 前提）・OCR・ProMotion・オフライン表示は実機未検証です（[docs/ios-altstore.md](./ios-altstore.md)）。

- **Android クライアント**（同じ API を使う姉妹実装、実験的・実機検証が必要）:
  - `android/src/app/devmoter/fast/*.java` のネイティブ Java クライアント（WebView なし）。iOS と同じく QR 専用ペアリング（6 桁コード承認）、PC ごとの Android Keystore（AES-GCM）暗号化 Cookie、セッション/チャット（承認・質問への回答・停止・スワイプ切替）、ターミナル（WebSocket `devmoter-terminal.v1`、`after` 再開、代替画面対応 VT、キーバー）、エージェント承認/停止、PC・プロジェクト・ファイル閲覧と Markdown 保存、通知/ハプティクス（JobScheduler で定期確認）、SQLite 応答キャッシュ。Liquid Glass と OCR は移植していません。
  - テストは `android/build-apk.sh` のビルド・署名検証と `.github/workflows/android-apk.yml` のみ。実機でのカメラ QR、ターミナル IME、バックグラウンド通知、Tailscale 経由の接続は未検証です（[android/README.md](../android/README.md)）。

### 15. リモートブラウザ / Remote browser

- **成熟度**: 実験的・オプトイン・プレビューのオリジン限定（`Experimental; opt-in, preview origin only`）。一般 Web 閲覧モードは未実装です。詳細と運用手順は [docs/REMOTE_BROWSER.md](./REMOTE_BROWSER.md)。
- **根拠となる API ルート**:
  - `server.mjs`, `server/browser-api.mjs`, `server/browser-session.mjs`, `server/browser-cdp.mjs`:
    - `GET /api/browser`, `POST /api/browser/sessions`, `GET/DELETE /api/browser/sessions/:id`, `POST /api/browser/sessions/:id/(actions|driver|ticket)`, `GET /api/browser/sessions/:id/screenshot`
    - `GET/POST /api/browser/agent-tokens`, `DELETE /api/browser/agent-tokens/:id`
  - `server/browser-websocket.mjs`: WebSocket `/api/browser/sessions/:id/socket`（`devmoter-browser.v1`、20 秒・1 回限りのチケット）
  - `server/browser-agent.mjs`, `cli/browser-mcp.mjs`, `cli/devmoter.mjs`: ホストローカル限定の `GET /api/browser/agent`, `POST /api/browser/agent/(open|driver|actions|close)`、`devmoter browser-mcp`
  - `server/agent-run-service.mjs`, `server/agent-run-api.mjs`: Agent Run の `context.browser`（`read` / `act`）による Codex への MCP 注入
  - UI: `src/remote-browser.ts`, `src/remote-browser.css`, `src/unified-workspace-nav.ts`（☰ → ブラウザ）
- **対応するテストファイル**:
  - `tests/browser-session.test.mjs`, `tests/browser-cdp.test.mjs`, `tests/browser-api.integration.test.mjs`, `tests/browser-websocket.test.mjs`, `tests/browser-mcp.test.mjs`, `tests/remote-browser-ui.test.mjs`, `tests/browser-host-capability.test.mjs`, `tests/browser-tool.test.mjs`, `tests/listener-identity.test.mjs`
  - 実サンドボックス: `tests/browser-sandbox.real.test.mjs`（bubblewrap が使えない環境では skip。プロジェクト非マウント・プレビュー以外への TCP / DNS / UDP 遮断を実コマンドで確認）
  - 実 Chromium: `tests/browser-session.chromium.test.mjs`, `e2e/remote-browser.test.mjs`（Chromium が無い・サンドボックスで起動できない環境では skip。`DEVMOTER_TEST_CHROMIUM_REQUIRED=1 DEVMOTER_TEST_SANDBOX=required` で必須化）
- **未検証範囲**:
  - CI のランナーでは実 Chromium テストが skip されます。実 Chromium での合格確認は x86_64 + Chrome for Testing + bubblewrap のみです。
  - ARM64 ホスト、Debian の `chromium` パッケージは未検証です。
  - 実際の Codex / OpenCode からの `devmoter browser-mcp` 起動は未検証です（MCP は偽 API に対する JSON-RPC テストのみ）。OpenCode への自動注入はありません。
  - 実 iPhone / Android / iOS クライアントでのソフトウェアキーボード・IME・ジェスチャ・バックグラウンド復帰は未検証です。

---

## README.zh-CN.md（v2 表・16 行）との対応

[README.zh-CN.md](../README.zh-CN.md) の「功能状态」表は v2 構成の 16 行を残しているため、全言語版の整合対象として以下に根拠を対応づけます。

| README.zh-CN.md 行 | 状態 | 根拠となる API ルート | 対応するテストファイル | 備考・未検証範囲 |
| --- | --- | --- | --- | --- |
| OpenCode | ✅ Shipped | `/api/opencode/*`, `/api/health` | `tests/opencode-adapter-routes.integration.test.mjs`, `tests/backend-integration.test.mjs`, `tests/pwa-backend.integration.test.mjs` ほか | #1 Agent Workspace 参照 |
| Codex | ✅ Shipped | `/api/codex/*`, `/api/health` | `tests/codex-bridge.test.mjs`, `tests/backend-integration.test.mjs`, `tests/auth-server.integration.test.mjs` ほか | #1 Agent Workspace 参照 |
| Projects | ✅ Shipped | `/api/projects`, `/api/projects/:id/*` | `tests/auth-server.integration.test.mjs`, `tests/server-smoke.test.mjs`, `tests/advanced-features.test.mjs` ほか | #2 Projects 参照 |
| GitHub workspace | **🧪 Experimental** | `/api/github/*` | `tests/github.test.mjs`, `tests/github-managed-path.test.mjs`, `tests/github-picker-regression.test.mjs` | 今回 `✅ Shipped` から引き下げ（#3 参照） |
| Session control | 🧪 Experimental | `/api/session-control/*`, `/api/agent-runs*`, `/api/agent-fleets*` | `tests/session-control-reliability.test.mjs`, `tests/session-control-security.test.mjs`, `tests/session-search-query.test.mjs` ほか | #6 Session Control 参照 |
| Reviewed Changes / Tasks | 🧪 Experimental | `/api/workflow/projects/:projectId/*` | `tests/task-workflow.test.mjs`, `tests/review-overlay-ui.test.mjs` | #5 Reviewed Changes 参照 |
| Project context / local index | 🧪 Experimental | `/api/projects/:id/index/*`, `/api/projects/:id/map`, `/api/projects/:id/context`, `/api/projects/:id/context/resolve`, `/api/knowledge/notes*` | `tests/project-index.test.mjs`, `tests/tools-ai-server.integration.test.mjs`, `tests/context-references-v3.test.mjs`, `tests/context-attachments-v3.test.mjs`, `tests/knowledge-store.test.mjs` | 非 Linux や大規模リポジトリでのインデックス性能は実機未検証 |
| Knowledge notes (Home → ナレッジ) | 🧪 Experimental | `/api/knowledge/notes*`（UI: `src/knowledge.ts`、一覧・作成・編集・削除確認・ピン留め・タイトル検索・プロジェクト絞り込み・複製・Markdown 書き出し/取り込み） | `tests/knowledge-ui.test.mjs`, `tests/knowledge-store.test.mjs`, `tests/auth-server.integration.test.mjs` | 実機ブラウザでのファイル保存・取り込みは未検証（jsdom テストのみ） |
| Prompt templates | 🧪 Experimental | `/api/prompt-templates*`（保存・編集・削除・プロジェクト別整理・バックアップ/復元）。変数の展開・プレビュー・入力欄への挿入はブラウザ側のみで行い、自動送信はしない | `tests/prompt-template-store.test.mjs`, `tests/prompt-template-core.test.mjs`, `tests/auth-server.integration.test.mjs` | UI は実機ブラウザで未検証 |
| Persistent terminal | 🧪 Experimental | `/api/terminal/sessions*`, WebSocket `/api/terminal/sessions/:id/socket` | `tests/terminal-persistence.test.mjs`, `tests/terminal-websocket.integration.test.mjs`, `tests/terminal-sessions-security.test.mjs` ほか | #7 Terminal 参照 |
| Remote browser | 🧪 Experimental | `/api/browser*`, WebSocket `/api/browser/sessions/:id/socket` | `tests/browser-session.test.mjs`, `tests/browser-api.integration.test.mjs`, `tests/browser-mcp.test.mjs` ほか | #15 リモートブラウザ参照 |
| API Chat / model routing | 🧪 Experimental | `/api/llm/*`, `/api/advanced/models*`, `/api/advanced/providers` | `tests/multi-api*.test.mjs`, `tests/model-routing.test.mjs`, `tests/advanced-features.test.mjs` ほか | #8 API Chat / Routing 参照 |
| Automation / control plane | 🧪 Experimental | `/api/control/*`, `/api/automation/*`, `/api/user-automation*` | `tests/control-plane-v3.test.mjs`, `tests/automation-api-v3.test.mjs`, `tests/user-automation.test.mjs` ほか | #12 Automation / Integrations 参照 |
| Antigravity / Claude 集成 | 🧪 Experimental | `/api/integrations/status`, `/api/integrations/(antigravity\|claude)/launch`, `/api/integrations/antigravity/remote/(start\|stop)` | `tests/integration-launch-210.test.mjs`, `tests/integration-launch-contracts.test.mjs`, `tests/integrations-security.test.mjs`, `tests/auth-server.integration.test.mjs` | Chromebook/Crostini 実機起動（#210）未検証 |
| PWA / mobile UI | ✅ Shipped | `/manifest.webmanifest`, `/sw.js`, `/icon-*.png`, `/apple-touch-icon.png`, `/login.*`, `/api/health` | `tests/pwa-backend.integration.test.mjs`, `tests/pwa-public-assets.test.mjs`, `tests/index-html-pwa-meta.test.mjs`, `e2e/*.test.mjs` ほか | #13 Web / PWA 参照 |
| Passkey / device controls | 🧪 Experimental | `/api/auth/passkey/*`, `/api/devices*`, `/api/pairings*` | `tests/passkey-auth-v3.test.mjs`, `tests/passkey-owner-session.test.mjs`, `tests/auth-v2-server.integration.test.mjs`, `tests/pairing-flow.integration.test.mjs` | 実機 WebAuthn / iOS Safari WKWebView でのパスキー動作未検証 |
| Library | 🗺️ Planned | **根拠なし** | **根拠なし** | 未実装（[ROADMAP.md](../ROADMAP.md) に計画中として明記） |
| Microsoft 登录 | ✅ Available | `POST /api/auth/microsoft/start`, `GET /api/auth/microsoft/callback`, `POST /api/auth/providers/(google\|microsoft)/disconnect` | `tests/oidc-auth.test.mjs`, `tests/auth-v2-server.integration.test.mjs` | ホスト側 OAuth アプリ設定が必要。実プロバイダ環境での本番検証はホスト依存（[ROADMAP.md](../ROADMAP.md), [docs/auth-v2.md](./auth-v2.md)） |
| Apple 登录 | 🗺️ Planned | **根拠なし** | **根拠なし** | 未実装（[ROADMAP.md](../ROADMAP.md) に計画中として明記） |
