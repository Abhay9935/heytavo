# DevMentor AI Security Audit

Date: 28 October 2026. Candidate branch: `security/owasp-hardening`, based on `63cfca7`.

**Status: implemented and locally verified; production security sign-off is pending.** No claim of a successful production deployment, real Google login, live Firebase persistence, hosted Judge0 isolation or post-deployment ZAP result is made below.

## Before and after

| Measurement | Critical | High | Medium alert types | Low alert types | Informational alert types | Alert instances |
| --- | --- | --- | --- | --- | --- | --- |
| User's verified production baseline | 0 | 0 | 3 | 7 | 11 | 78 |
| Candidate local passive ZAP scan | Not a separate ZAP category | 0 | 0 | 1 | 1 | 8 |
| Production after these changes | **Not verified** | **Not verified** | **Not verified** | **Not verified** | **Not verified** | **Not verified** |

The local scan used the official ZAP 2.17.0 engine in `ghcr.io/zaproxy/zaproxy:bare`, image digest `sha256:99575ac0542e9b424177589d70720c0426ca410005812d3c10bd16370bbb4f54`. Its automation plan ran only the spider, passive-scan wait and JSON report jobs; it found 121 URLs. No active scan, alert filters, risk changes or exclusions were used. The remaining low alert is Timestamp Disclosure (five instances); the informational alert is Modern Web Application (three instances).

This was a local HTTP build with the candidate response policies, not the permanent HTTPS deployment. Different transport, reachable resources, rule versions and authentication coverage prevent treating its numbers as a measured production reduction. The original complete ZAP report was not supplied; the counts and the two exact asset findings were supplied by the owner. Raw local evidence is in `.debug/security/zap-local.json` and the final rerun log/report, not in publicly served assets.

## Fixed vulnerabilities and controls

| Original issue / risk | Root cause and affected files | Remediation | Verification and status |
| --- | --- | --- | --- |
| Missing Hosting CSP | Only Express set CSP; Hosting delivered the public HTML independently. `firebase.json`, `security/headers.mjs`, Hosting workflows | Shared static Hosting policy, exact Firebase/Google/API origins, no wildcard sources or `unsafe-eval`, no inline script attributes, object/base/form/frame restrictions. Deployment preparation adds only the configured public execution/auth origins. | Config and actual local HTTP assertions; production-browser tests and local passive scan pass. **Live rollout pending.** |
| Missing clickjacking protection | Hosting lacked X-Frame-Options and frame-ancestors. | Application responses use DENY and `frame-ancestors 'none'`. The separate, secret-free sandbox bootstrap can be framed only by the app and is forced into an opaque origin. | HTTP policy tests and real sandbox isolation checks pass. **Live rollout pending.** |
| External font stylesheet without SRI | Runtime Google Fonts stylesheet in `index.html`. | Locally licensed WOFF2 files and `@font-face`; original family names, weights and swap behavior retained. No fabricated SRI hashes. | Actual font loading under CSP, nine widths, original landing checks. License and package provenance in `docs/security-fonts.md`. |
| Missing MIME/referrer/permissions headers | Hosting cache rules contained no security headers. | nosniff; strict-origin-when-cross-origin; unused device capabilities disabled. Clipboard and app fullscreen behavior retained. | Required-header HTTP regressions included in `npm run test`; local scan no longer reports these omissions. **Live rollout pending.** |
| Cross-origin policy omissions | Firebase popup flow needs its opener; the app does not establish a COEP-compatible dependency contract. | COOP same-origin-allow-popups for Google authentication; CORP same-origin for app resources. Explicit narrow public-sandbox exception. COEP not enabled blindly. | Local checks pass. **Real configured Google popup and App Check smoke still required.** |
| Fragile client code isolation | Browser samples originally ran in an app-origin blob worker; preview depended on inline srcDoc script. | Opaque-origin iframe/worker with separate restrictive HTTP CSP, denied network/forms, parent/storage separation, bounded input/output, timeout/cleanup and malformed-message rejection. Main app gains no eval/blob-script exception. | Real browser tests exercise native fetch/storage bypass attempts, source diagnostics, infinite loop termination and working preview interaction. Browser memory is not a hard hostile-code limit. |
| Forwarding-header quota bypass / per-instance limits | User-controlled X-Forwarded-For selected the quota key. | Bounded connection accounting ignores spoofed forwarding; verified UID and canonical endpoint scope control cost. Optional atomic Firestore quotas, default in managed Cloud Run/Functions, fail closed. All maps have capacity bounds. | Spoofed-header, key-capacity, expiry and path-alias tests pass. **Concurrent Firestore test added but local emulator download is blocked.** |
| Inconsistent authorization/error boundaries | Gateway did not request production token revocation checks; backend configuration failures could appear as bad user tokens. | Production revocation checks preserved in main server and enabled in gateway. SDK expiry/revocation failures produce 401; known identity infrastructure failures produce sanitized 503. Actor identity always comes from verification. | SDK-boundary regression tests cover revoked/expired/disabled tokens and production checkRevoked=true; actual malformed tokens are rejected through HTTP. **Runtime identity permissions must be verified.** |
| Loose API inputs, methods and upstream handling | Several handlers coerced arbitrary values, omitted Allow, accepted loosely parsed repository URLs or followed upstream defaults. | Type/enum/image/depth/size validation; 405 with Allow; exact HTTPS GitHub repository parsing, fixed provider hosts, no redirects with credentials, streamed upstream response limits, exact-origin CORS. | All sensitive method restrictions, invalid bearer requests, CORS and SSRF-shaped URL cases pass. Existing integration and native suites pass. |
| Potential credential retention and log disclosure | App drafts can contain pasted credentials; raw SDK errors can contain requests, URLs or prompts. | High-confidence credential formats remain only in current-tab memory via app storage wrappers, with recognized old cache values removed on access. Firebase SDK-managed persistence and public Firebase configuration are untouched. Server logs retain event/status/type, not serialized SDK errors. | Ordinary persistence, credential refusal/recovery, public Firebase config allowance and log-redaction tests pass. Format detection is not exhaustive secret recognition. |
| Prompt-injection boundary | Some assistant instructions shared the user-text channel with project content. | Explicit trust policy at the model system-instruction boundary for code, READMEs, uploads, history and repository content. Code remains a reviewable proposal; no server execution/tool privilege is granted to model output. | Source review and existing AI recovery/schema checks. A prompt alone is not a security boundary; auth, rules and execution isolation remain independent. |

## Exact source of the reported eval finding

Owner-reported historical asset: `/assets/config-DKHpMwMV.js`, evidence `eval(`. The current built config asset contains the corresponding RE2JS prefilter implementation. Dependency chain: Firebase **13.1.0** → `@firebase/firestore` **4.19.0** → `re2js` **2.9.0**.

`node_modules/re2js/build/index.js` defines `Prefilter.eval(input, pos)` (around line 3547). Its switch handles NONE/EXACT/AND/OR by calling `input.hasString`, `hasAnyString`, or other `Prefilter.eval` methods and returning booleans. This is not the ECMAScript global eval function, a Function constructor or JavaScript source evaluation. It was not renamed, patched or removed to hide the alert. The historical file itself could not be fetched here; attribution is corroborated by the matching current bundle and dependency source, not a byte-for-byte historical asset comparison.

The production build now parses all generated JavaScript ASTs and fails on direct global eval, Function construction/calls and string timers. Observed result: **101 assets, zero such calls, three member `.eval` calls**. This static check does not prove absence of every possible alias/dataflow-based dynamic execution. Browser tests also verify that a real UI event cannot evaluate a JavaScript string under CSP. The intentionally executed learner code runs separately in the opaque-origin sandbox.

## Exact source of the five reported timestamp values

All five values occur in `@firebase/webchannel-wrapper` **1.0.7**, `dist/bloom-blob/esm/bloom_blob_es2018.js`, in the MD5 implementation used by Firestore's Bloom-filter support. They are mathematical constants, not timestamps, user activity or deployment metadata.

| Decimal evidence | Hexadecimal constant |
| --- | --- |
| 1732584193 | `0x67452301` |
| 1735328473 | `0x676f02d9` |
| 1770035416 | `0x698098d8` |
| 1804603682 | `0x6b901122` |
| 1839030562 | `0x6d9d6122` |

The initial state and round arithmetic are directly visible in that dependency. Changing them would corrupt the SDK algorithm. They are retained, and the five raw low-alert instances remain in the local ZAP report. Nothing is excluded or downgraded in the scanner.

## API, storage, Firestore and dependency review

- Reviewed blueprint generation, assistant, repository audit, execution, integrations, both notification APIs and all three internal operational APIs. Expensive work follows authentication; privileged operational routes require constant-time checked server secrets, not client role flags. Project notifications compare server-loaded ownership against verified UID. The assistant rejects a supplied different owner; client context is not an authority to read somebody else's stored project.
- Bearer credentials are not automatically attached by browsers to cross-origin requests. The application creates no custom cookie session; cookie CSRF middleware was not added. GitHub OAuth uses bounded, expiring, single-use random state and a same-origin return URL. Firebase/Google-managed cookies were not modified. Sec-Fetch request headers were not faked as response headers.
- Firestore owner rules were reviewed and retained. A new emulator matrix covers foreign reads/lists/updates/deletes, ownerId forgery, foreign project links, notifications, private user/activity paths, internal quotas and legitimate owner/atomic project-plus-blueprint operations. Existing three rules suites are retained. **These emulator suites have not run locally because the official emulator binary download returned HTTP 403, including the escalated attempt. CI is configured to run them against demo projects only.**
- Browser storage inventory is in `.debug/security/storage-inventory.txt`. No manually stored app service key, GitHub OAuth token or Firebase Admin credential was found. GitHub tokens stay in the server's existing bounded OAuth vault; Firebase authentication persistence remains SDK-managed. Normal recovery drafts can still contain confidential product/code content, and unknown credential formats cannot be reliably detected. Shared-device retention and secret-pasting controls remain an operational responsibility.
- Reachable Git history scan: **24 commits, 579 text blobs**, non-shallow repository; no genuine key/token/private key found. The only historical private-key-marker match is a checked-in negative test that rejects private-key content, with no key body. Values were not printed. This is a pattern scan of reachable history, not an exhaustive proof about every secret format or unreachable object. No credential rotation was indicated by the observed evidence.
- Baseline and final `npm audit`: **0 known vulnerabilities**; final production-only audit also **0**. Zero dependency vulnerabilities needed fixing. Outdated versions were inspected; no forced upgrades, breaking majors or dependency-alert suppression were used. Font packages and the pinned CLI/formatter were tooling inputs, not new application runtime dependencies.

## Verification performed

| Check | Observed result |
| --- | --- |
| Pre-change lint, full test suite and full build | Pass |
| Final `npm run lint` | Pass |
| Final `npm run test` including new security checks | Pass |
| Final `npm run build` (client plus server) | Pass; existing large-chunk warning remains |
| Production-build JavaScript audit | Pass, 101 assets, zero direct eval/Function/string timers |
| Production-like CSP/browser/font/isolation tests | Pass at 1920, 1440, 1366, 1280, 1024, 768, 430, 390 and 360 widths |
| Existing focused browser interaction suite | Pass: discovery, creation, deletion, project switching, persistence/retry, feature approval, tools, specialist guides, practice/learning, editor diagnostics and responsive flows. Auth/Firestore/AI/external provider results use controlled fixtures. |
| Updated gateway image build and container HTTP checks | Pass: non-root startup, no compiler, exact-origin CORS and missing/invalid token rejection. Valid-token revocation/IAM and provider execution still need live verification. |
| Real GCC/G++ limited Docker fixtures | Pass, including non-root/no host files/secrets/metadata network, timeout and output-limit checks. This does not verify the hosted Judge0 runtime. |
| Official ZAP passive candidate scan | Pass execution; 0 high, 0 medium, 1 low and 1 informational type, as qualified above |
| Firestore emulator matrix and concurrent server quotas | Added; execution blocked locally by emulator download HTTP 403 |
| Real Google login/logout, live App Check/Mentor, production owner writes and hosted judge | Not verified in this workspace; fixtures are not substituted for live evidence |

The full browser regression found an existing fresh-feature handoff problem: a new AI Lab prefill could inherit the last approved plan's stage. It now seeds the same fresh draft/stage before consuming the handoff, including React StrictMode's repeated initializer. Existing tests exercise that transition. Earlier working code and saved data contracts were preserved.

## Deployment and remaining work

Work is isolated on the security branch. No Firebase CLI deployment, deploy token, service-account key request, temporary tunnel or destructive production test was used. The existing Hosting Actions workflows are preserved, with security header preparation added. Publishing Hosting does not by itself deploy a separate Node/Cloud Run/execution gateway runtime.

At the time of this report, GitHub Actions API inspection is forbidden and this workspace's HTTP proxy rejects the permanent URL. Those are workspace verification restrictions, not evidence that Firebase App Check or the site is failing. Hardening code commit `bc4f79e` was pushed successfully to `origin/security/owasp-hardening`. Draft PR creation was attempted normally and outside the sandbox; both GitHub GraphQL requests were forbidden. No PR number or successful CI result can be claimed. Open https://github.com/Abhay9935/devmentor-ai/compare/main...security/owasp-hardening?expand=1 to review/create the PR. The permanent Firebase URL updates only after reviewed changes reach main and the Hosting workflow succeeds.

Before production sign-off:

1. Observe the real emulator ownership and shared-quota CI results; do not waive a failed rules test.
2. Verify configured Google popup/login/logout, Firestore owner persistence/deletion, App Check and Mentor AI in a real browser on an authorized deployment domain. Confirm reserved Firebase auth helpers remain functional.
3. Verify the backend/gateway runtime identity can perform production token-revocation checks and shared quota transactions before rolling out those server changes. Configure TTL, appropriate edge limits and Firebase AI quotas; a per-instance map or App Check alone is not a complete cost-abuse control.
4. Review and merge the security branch through the repository process, observe the Hosting deployment, and run the new live-header and official passive baseline workflow. Preserve raw alerts even when an issue is documented as a false positive.
5. Verify deployed native provider isolation independently of its configuration flag; review the OAuth vault's single-instance constraint before scaling integrations. Browser samples are not a memory-limited hostile-code grading service.

**Provisional engineering readiness estimate: 6.5/10.** This is a subjective readiness assessment, not a ZAP score or a guarantee. The candidate has substantially stronger controls and useful local evidence, but the unobserved rules CI, real-provider authentication, server rollout and post-deployment scan prevent a final production-ready rating. The application is not described as “100% secure” or “unhackable”.

## Exact files modified or added

The list below is generated from the candidate working tree. Test logs, downloads, emulator/tool caches, raw scan output and build artifacts are intentionally outside the tracked source change.

- `.env.example`
- `.github/workflows/firebase-hosting-merge.yml`
- `.github/workflows/firebase-hosting-pull-request.yml`
- `.github/workflows/security-baseline.yml`
- `.github/workflows/security-regression.yml`
- `.gitignore`
- `SECURITY_AUDIT_FINAL.md`
- `docs/security-fonts.md`
- `docs/security-operations.md`
- `firebase.emulators.json`
- `firebase.json`
- `index.html`
- `package.json`
- `public/sandbox/preview.html`
- `public/sandbox/preview.js`
- `public/sandbox/runner.html`
- `public/sandbox/runner.js`
- `scripts/auditBuildJavaScript.mjs`
- `scripts/checkLiveSecurity.mjs`
- `scripts/firestoreSecurityTest.ts`
- `scripts/prepareHostingSecurity.mjs`
- `scripts/securityBrowser.ts`
- `scripts/securitySmoke.ts`
- `security/headers.mjs`
- `server/adminNotificationHandlers.ts`
- `server/apiHandler.ts`
- `server/assistantHandler.ts`
- `server/authFailure.ts`
- `server/boundedResponse.ts`
- `server/codeExecutionHandler.ts`
- `server/cors.ts`
- `server/digestService.ts`
- `server/geminiService.ts`
- `server/index.ts`
- `server/integrations/github.ts`
- `server/integrations/handler.ts`
- `server/native/gateway.ts`
- `server/notificationHandlers.ts`
- `server/notificationService.ts`
- `server/rateLimit.ts`
- `server/repositoryAuditHandler.ts`
- `server/requestValidation.ts`
- `server/security.ts`
- `server/securityLog.ts`
- `src/assets/fonts/jetbrains-mono-OFL.txt`
- `src/assets/fonts/jetbrains-mono-latin-ext-wght-normal.woff2`
- `src/assets/fonts/jetbrains-mono-latin-wght-normal.woff2`
- `src/assets/fonts/plus-jakarta-sans-OFL.txt`
- `src/assets/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2`
- `src/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2`
- `src/components/screens/FeatureBuilderScreen.tsx`
- `src/components/screens/VibeWorkspaceScreen.tsx`
- `src/components/ui/SandboxPreview.tsx`
- `src/firebase/aiLogicService.ts`
- `src/fonts.css`
- `src/index.css`
- `src/services/repositoryAuditClient.ts`
- `src/utils/aiTrustPolicy.ts`
- `src/utils/browserJudge.ts`
- `src/utils/browserStorage.ts`
- `src/utils/credentialMaterial.ts`
- `src/utils/isolatedSandbox.ts`
- `src/utils/publicRepositoryUrl.ts`
- `vite.config.ts`
