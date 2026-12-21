# FAST Split Decision Record (2026-12-20)

DevMoterファミリーの独立製品分断に基づき、FAST側に残っていた重複機能を削除し、関連エンドポイントをHTTP `410 Gone` の薄い案内応答へ置換した。

## 削除したファイル

### Browser（正本: `DevMoter-Browser`）
- `server/browser-agent.mjs`
- `server/browser-api.mjs`
- `server/browser-cdp.mjs`
- `server/browser-netns-relay.mjs`
- `server/browser-session.mjs`
- `server/browser-tool.mjs`
- `server/browser-websocket.mjs`
- 関連テスト（11件）: `tests/browser-*.test.mjs`

### Knowledge（正本: `DevMoter-Knowledge`）
- `server/knowledge-api.mjs`
- `server/knowledge-store.mjs`
- 関連テスト（1件）: `tests/knowledge-store.test.mjs`

### Vault（正本: `DevMoter-Vault`）
- `server/secret-vault-api.mjs`
- 関連テスト（2件）: `tests/secret-vault-api.test.mjs`, `tests/secret-vault-server.integration.test.mjs`

### Agent（正本: `DevMoter-Agent`）
- `server/agent-run-api.mjs`
- `server/agent-run-registry.mjs`
- `server/agent-run-service.mjs`
- 関連テスト（2件）: `tests/agent-run-api.test.mjs`, `tests/agent-run-service.test.mjs`

### Office残存ドキュメント（PR #1153/#1154で本体削除済み）
- `docs/office.md`

## 薄型化（410 Gone 応答）したルート

| ルート | 応答 | 案内先 |
| --- | --- | --- |
| `/internal/browser-agent`, `/internal/browser-agent/*` | `410 Gone` | `DevMoter-Browser` |
| `/api/browser`, `/api/browser/*` | `410 Gone` | `DevMoter-Browser` |
| `/api/advanced/browser`, `/api/advanced/browser/*` | `410 Gone` | `DevMoter-Browser` |
| `/api/secrets`, `/api/secrets/*` | `410 Gone` | `DevMoter-Vault` |
| `/api/knowledge/notes`, `/api/knowledge/notes/*` | `410 Gone` | `DevMoter-Knowledge` |
| `/api/agent-runs*`, `/api/agent-fleets*` | `410 Gone` | `DevMoter-Agent` |

`server.mjs` の `hostRuntime` における `browser` capability も `state: "unavailable"` に更新した。

## 残置したものと判断理由

### `server/secret-store.mjs`（および `server/secret-redaction.mjs`）
- **理由**: Multi API（`server/multi-api.mjs`）の認証情報や既存の暗号化シークレットを失わないためのローカルストアとしてFAST本体が依存している。
- **Vault製品との境界**: 外部向けVault API（`/api/secrets*`, `server/secret-vault-api.mjs`）は削除し、`DevMoter-Vault` に移管した。FAST内蔵の `secret-store.mjs` はFAST自身のプロバイダ認証情報管理のみに限定する。

### FAST専用コーディングエージェント機能（`server/agent-mode-policy.mjs` 等）
- **理由**: OpenCode / Codex / Devin / Antigravity のAIチャットブリッジやモード制御（`agent-mode-policy.mjs`）はFASTの中核機能であり、汎用エージェントオーケストレーションとは責務が異なる。
- **Agent製品との境界**: 汎用エージェント実行・フリート管理（`agent-run-service.mjs`, `agent-run-api.mjs`, `agent-run-registry.mjs`, `/api/agent-runs*`, `/api/agent-fleets*`）は削除し、`DevMoter-Agent` に移管した。

### 触っていない範囲
- GitHub認証 / Webhook関連
- Multi API本体（`server/multi-api.mjs` 等）とその認証情報ストア
- open PR #965 / #1155 に関連するファイル・ブランチ
