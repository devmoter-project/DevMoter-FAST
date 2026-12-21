# Auth inventory + DevMoter-Auth adapter — DevMoter-FAST (2026-12-21, Track B)

- Base: `main` @ `a253586fbfc06501ff0cceb9b6ecfebbb6c7c072` (fixed SHA recorded before changes; verify against
  GitHub before merging — main may have moved).
- Auth contract source: `devmoter-project/DevMoter-Auth` main
  `a182adefd400afda68d72bc779d85e847147bc11` — minimal Python slice,
  **NO-RELEASE**: issuer `http://127.0.0.1:8787`, evidence schema `1.0`,
  OAuth code+PKCE S256 / device flow contracts, TOTP, sessions, pairing.
  **Not implemented in Auth yet:** JWS/JWKS signing, HTTP transport,
  real WebAuthn verification, live family integration (Auth issues #10–#17).
- Proposed audience for this product: `devmoter:fast` (contract proposal;
  Auth does not yet publish an audience registry — unverified).

## Responsibilities (unchanged)

Auth = identity proof only, grants zero permissions. Security Agent = final
authorization (incl. MFA/step-up and operation approval). Vault = secrets.
HOME = sole remote entry point (Tailscale Serve maintained, Funnel prohibited).
FAST product access control, API keys, ownership checks and operation approvals stay in FAST/Security Agent; Auth evidence only proves identity.

## Current authentication inventory

| Area | Implementation | Dependencies | Callers |
| --- | --- | --- | --- |
| Account / user | server/external-auth.mjs (ExternalAuth, owner identity), server/owner-session-store.mjs, public/login.js, docs/auth-v2.md | - | server.mjs; tests/{external-auth,auth-v2-server.integration,account-ui}.test.mjs |
| OAuth / OIDC | server/oidc-auth.mjs (411 lines), integration/os/src/oidc-client.mjs (913 lines, relying party) | oauth4webapi 3.8.9 | server.mjs imports createOidcRelyingParty/OidcAuth; tests/oidc-auth.test.mjs |
| Login / password | server/auth.mjs (bind safety, credential compare), server/auth-guard.mjs (rate-limit tiers), server/mobile-login.mjs, cli/mobile-login.mjs | - | server.mjs, server/{external-auth,automation-api,system-features}.mjs |
| MFA / TOTP | via OIDC provider / external auth (amr handling in integration/os/src/oidc-client.mjs, public/login.js); no standalone TOTP module found | - | tests/security-agent-sign-in.test.mjs |
| Passkey / WebAuthn | server/passkey-auth.mjs (510 lines) | @simplewebauthn/server 14.2.0 | server.mjs; tests/{passkey-auth-v3,passkey-owner-session}.test.mjs |
| Device auth / pairing | server/pairing-qr.mjs, cli/pairing-qr.mjs, server/device-gate.mjs, docs/mobile-qr-pairing.md | - | tests/{pairing-qr,cli-pairing-qr,pairing-flow.integration}.test.mjs |
| Session | server/owner-session-store.mjs (327 lines), server/session-control.mjs, server/auth-audit.mjs | - | ExternalAuth; tests/{owner-session-store,auth-availability,consolidation-auth-lifecycle}.test.mjs |
| AuthZ / API keys (keep) | server/access-policy.mjs, server/agent-mode-policy.mjs, server/proxy-route-policy.mjs, server/multi-api.mjs (provider API keys) | - | server.mjs route guards |

Existing tests: tests/{auth,auth-guard,auth-audit,external-auth,oidc-auth,passkey-auth-v3,mobile-login,pairing-qr,owner-session-store,security-agent-sign-in}.test.mjs etc. (350 test files total in repo scan).

## Adapter added in this PR (additive, not wired)

- `server/devmoter-auth-adapter.mjs` — zero-dependency fail-closed client for Auth evidence:
  strict schema/issuer/audience/subject/session/amr/expiry validation
  mirroring Auth `models.validate_evidence`, PKCE S256 authorization-request
  builder, discovery check. Because Auth signing/JWKS is unimplemented,
  `authenticate()` **denies** unless a cryptographic verifier or Auth
  introspection function is injected; shape checks alone never authenticate.
  Disabled by default; disabled also denies (no unauthenticated fallback).
  Issuer policy: loopback HTTP by default; HTTPS `*.ts.net` only with explicit
  Tailscale-Serve attestation flag (Funnel prohibited; hostname alone cannot
  prove Serve vs Funnel).
- `tests/devmoter-auth-adapter.test.mjs` — contract tests for the above.
- This document.

**Not done / unverified:** legacy authentication is intentionally untouched
(no deletion, no weakening, no bypass of Security Agent authorization/MFA,
product access control/API keys/ownership/approval all retained). The adapter
is not yet wired into request handling, and live Auth E2E is not verified.
Future: server.mjs auth selection gains an opt-in Auth-evidence path beside ExternalAuth/OidcAuth/PasskeyAuth; legacy paths remain until Auth signing/JWKS + live E2E pass. Adapter is additive and not wired into server.mjs yet.

## Migration gates before legacy removal

1. Auth implements JWS/JWKS (or a specified introspection endpoint) + transport.
2. Audience registry and subject mapping for `devmoter:fast` are agreed.
3. Live E2E: login → evidence → this product → Security Agent authorization,
   including expiry/revocation/step-up failure cases (fail-closed).
4. Mari approves cutover per product; only then is legacy auth removed.
