# Security operations and verification

## Hosting and authentication

`security/headers.mjs` is the shared source of response policies. `firebase.json` holds the default production-domain configuration. Both Hosting workflows run `scripts/prepareHostingSecurity.mjs` in the ephemeral checkout to include the exact configured Firebase auth domain and optional execution gateway origin. No wildcard service origin is added. The script leaves Firestore settings, caching boundaries and SPA rewrites intact. Validate custom production domains before publishing.

The application denies framing and inline script attributes, uses local fonts, and does not allow string evaluation. Inline **style attributes** remain available for React/Motion layout; inline application style elements are not allowed. Firebase Google popup authentication uses `same-origin-allow-popups` to retain its cross-origin opener handshake. COEP is deliberately omitted because Firebase/Google authentication frames and provider resources do not establish an application-wide cross-origin isolation contract. Do not enable it merely to remove an informational scan result. Firebase's reserved authentication helper routes remain provider-managed; a real popup/login/logout and App Check/AI smoke test is required on the configured deployment before sign-off.

Only public `/sandbox/**` bootstrap resources have the separate embeddable policy. Their iframe omits `allow-same-origin`; the HTTP sandbox policy independently enforces that boundary. The practice worker is created inside this opaque origin, with network denied by CSP. The Vibe preview runs user code there through a blob script; it cannot read app storage or parent DOM. These resources contain no Firebase configuration, tokens or credentials. This scoped exception is necessary for the actual feature and does not relax application scripts or authenticated APIs. Browser sample execution is a convenience runner, not a trusted hidden-test judge or a hard per-worker memory sandbox; native judging remains on the separately isolated provider.

## Runtime identity and quotas

Firebase Admin verifies signature, issuer, audience and expiry, plus revocation in production. This now also applies to the standalone execution gateway. Attach a runtime identity/workload identity with `firebaseauth.users.get` access for revocation checks. Do not ship a service-account key to the client, learner sandbox, repository or chat. Backend credential/network failures return sanitized 503 responses; expired/revoked/invalid user tokens return 401.

Connection quotas ignore untrusted forwarding headers and have bounded memory. Authenticated quotas use canonical endpoint scopes and the verified UID. Managed Cloud Run/Functions defaults to atomic Firestore quotas; standalone/local services default to bounded memory. Set `RATE_LIMIT_BACKEND=firestore` for horizontally scaled non-Google runtimes and supply appropriate server Firestore access. Failures do not silently downgrade to memory. Configure TTL on `_serverRateLimits.expiresAt`; this collection remains denied to clients by the existing default-deny rules. Memory quotas alone are per-instance, and connection limits behind a shared proxy must be complemented by a correctly configured edge/WAF IP policy. Authentication and App Check are still required. Browser-direct Firebase AI calls also need appropriate Firebase AI quota/billing controls; Express quotas do not cover those calls.

The existing GitHub OAuth vault remains server-only, bounded and ephemeral. A horizontally scaled deployment needs sticky routing or an encrypted shared token vault before enabling that integration at scale. Recognized PATs, API secrets, complete private keys, JWTs and explicitly named Gemini keys are now refused by the app storage wrappers: they remain only in the current tab’s memory, and recognized existing app cache values are removed from disk on access. Public Firebase web configuration is not classified as a private secret. These format checks cannot recognize every possible secret. No manually stored browser credential was introduced. Existing account-scoped project/code/conversation drafts remain product content in browser storage for recovery; they can be confidential if users paste secrets. They are not a safe credential store. Use a shared-device retention/clear policy and never paste credentials into code/prompts. Firebase SDK-managed authentication persistence is unchanged.

## Verification commands

```sh
npm run lint
npm run test
npm run build
npm run test:security:browser
npm run test:firestore:emulator
AUDIT_ONLY_FLOWS=1 npm run test:browser
```

The rules command uses a pinned Firebase CLI and a `demo-` project on a local emulator, including the original rules tests, the cross-user matrix and concurrent server quota transactions. It never targets production. `security-regression.yml` runs these tests with Java 21 and a headless browser. `security-baseline.yml` runs the official passive ZAP baseline after a successful main Hosting deployment or explicit dispatch, along with real HTTP header assertions. It does not run active attacks, create issue spam or suppress alerts. Any warnings, including a documented false positive, remain in the raw report and may fail the check for review.

Real Google sign-in, attestation, provider availability, live ownership persistence and deployed native isolation require environment-specific smoke tests. Controlled browser fixtures and a green build are not evidence those external services succeeded. Do not claim the security audit is complete before the emulator tests, deployment, real authentication smoke and post-deployment scan are observed.
