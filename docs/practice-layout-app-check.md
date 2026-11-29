# Practice layout and App Check investigation

Historical record from before the standalone Learn and Practice screens were retired. The project UI/UX design reference remains available under Blueprints.

The production website remains https://devblueprint-ai-abk-1022.web.app. Changes publish through main and the existing GitHub Actions workflow; no direct Firebase deployment is required.

## Layout

`PracticeCodingWorkspace` still owns execution, stdin, diagnostics, publishing and tutor state. The existing problem description/examples/hints/recommendations are passed from `PracticeScreen` as content slots. There is one Run Results element, updated in place. At desktop widths of at least 1280px, it is immediately below the description in the independent left column. The editor, wrapping primary/secondary actions, Problems and contextual tutor remain in the right column. At narrower widths, the visual order is description → editor/input/actions → results → diagnostics/tutor → examples/hints/recommendations. The lesson playground keeps its single-column workflow.

Run / Run Public Tests / Submit stay visible in a three-column toolbar with readable, wrapping labels. Copy/fullscreen retain their existing editor controls; Reset/Save/tutor controls and the existing Publish disclosure use normal document flow. No absolute button coordinates or new editor dependency is introduced. Existing source-bound diagnostics, safe fix previews, draft keys, language registry, native gateway, hidden suites, progress and Firebase ownership rules remain intact.

The results panel shows pending execution, successful runs, public passes/failures, compiler/runtime errors, limit verdicts and unavailability separately. Public failures include public input, expected and received output with an explanation action. It never exposes hidden inputs, expected outputs or reference code. Only a completed execution scrolls the panel into view when its heading is off-screen; reduced motion is respected. It does not scroll at the start of an execution.

## Observed production configuration before the change

A direct inspection of the actual deployed configuration asset established:

| Production item | Observed status |
| --- | --- |
| Firebase API key | configured |
| Firebase auth domain | configured |
| Firebase project ID | configured; expected project |
| Firebase storage bucket | configured |
| Firebase sender ID | configured |
| Firebase web app ID | configured |
| reCAPTCHA Enterprise site key | configured |
| App Check initialization | present |
| Token auto-refresh | enabled |
| GitHub Actions site-key variable wiring | present |

No configuration values or token contents belong in the report. Repository variable-list access was denied by the GitHub integration, so the actual deployed bundle was used as evidence. A missing site-key build variable is **not** an established cause of the reported 401.

A fresh browser reached the genuine production sign-in screen. Its public App Check acquisition could not complete: the environment blocked the request to `www.google.com` for the reCAPTCHA Enterprise script. No exchange or signed-in AI request succeeded. This is an environment reachability observation, not evidence that the production key's domain list or web-app registration is incorrect. A signed-in learner's exact 401 endpoint has not been independently reproduced. No Firebase/Google account administration session is available here.

## Verified code defect and repair

In the installed Firebase SDK, `@firebase/ai`'s `getHeaders()` attaches the token returned by the internal App Check provider even when that result also contains an acquisition error. `@firebase/app-check` documents/implements a dummy token on that internal failure path. Consequently, merely initializing App Check and retrying the same AI call does not guarantee valid attestation; an acquisition failure can become an AI HTTP rejection.

The application now calls the **public** `getToken(appCheck, forceRefresh)` before AI initialization/generation. The public function rejects token acquisition errors rather than returning the internal dummy token. AI cannot start until it succeeds, using App Check on the same Firebase app as `getAI`. Missing configuration or a synchronous App Check initialization failure fails closed for AI while keeping Auth and project access available. The SDK's same-options initialization reuses its existing instance; production never enables the development debug flag. Token auto-refresh stays enabled. No privileged browser Gemini key or security bypass is introduced.

An App Check retry explicitly uses `getToken(..., true)`, then resends the failed question with its original code/language/problem/stdin/diagnostic/project context snapshot. New edits remain in the editor. Session history is deduplicated and concurrent sends are blocked. Verification is bounded and responds to cancellation; a hung challenge cannot leave the tutor busy indefinitely or later trigger an aborted AI request. The SDK's provider throttling is respected; force refresh does not bypass a rejected provider registration or its backoff.

The tutor shows a concise verification/unavailability message and preserves the question. An expandable **Technical details** section carries the safe support code, original failure category and failed stage (`app-check-initialization`, `app-check-token` or `ai-request`). A generic AI HTTP 401 remains an authentication failure unless there is App Check evidence; it is not relabeled solely by status. No token, API key, raw provider payload or request URL with query credentials is logged by this diagnostics layer.

The deployment workflow also runs `productionFirebaseConfig.mjs` before building: all seven required build inputs must be present, the project must be the expected production project, and the sender/web-app project numbers must agree. It emits field names with configured/missing status and safe mismatch descriptions only. This prevents publishing a future build that silently loses App Check configuration; it does not claim to validate external provider registration.

## Owner-confirmed setup gap and remaining verification

The owner confirmed the production web app had been **unregistered or configured with a different provider**, then saved a **reCAPTCHA Enterprise registration using the existing Enterprise site key**. No key replacement or hardcoding was needed. The domain allow-list, successful token exchange and signed-in AI response have not been independently verified from this cloud environment. Keep App Check enforcement enabled. These are the exact settings and live checks to verify if attestation still fails:

1. [Firebase project settings → General](https://console.firebase.google.com/project/devblueprint-ai-abk-1022/settings/general): locate the production web app. Its web app ID must match the `VITE_FIREBASE_APP_ID` repository variable; its project number must match the sender ID. Do not paste those values or tokens into chat.
2. [Firebase → App Check → Apps](https://console.firebase.google.com/project/devblueprint-ai-abk-1022/appcheck): that exact web app must be registered with **reCAPTCHA Enterprise**, using the same site key configured in `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`.
3. [Google Cloud → Security → reCAPTCHA](https://console.cloud.google.com/security/recaptcha?project=devblueprint-ai-abk-1022): select that Enterprise website key and check its allowed domains. `devblueprint-ai-abk-1022.web.app` must be allowed; include other actual production hostnames if they are used. Confirm that the key belongs to the intended project and is a website key. Do not disable domain verification or App Check enforcement.
4. Reopen the permanent site, sign in normally, use Practice → Ask Mentor AI → Explain Question. In the browser Network panel, distinguish the reCAPTCHA script/challenge, `firebaseappcheck.googleapis.com` token exchange, and `firebasevertexai.googleapis.com` AI request. Inspect the failed response reason locally. Never share request headers, tokens or complete URLs containing keys.
5. Retry once after correcting a setting. `app-check-token` means attestation failed before AI was sent; `ai-request` means verification completed and the AI request itself needs inspection. A real provider response is required before claiming the reported 401 is fixed.

## Verification limits

Regression coverage checks both requested practice URLs at 1920, 1536, 1440, 1366, 1280, 1024, 768, 430, 390 and 360px; single-panel desktop/mobile placement; non-overlapping/unclipped/readable actions; real JavaScript sample execution; controlled C success/compiler diagnostics; completion-only scrolling; and forced-refresh retry preserving an earlier context after new edits. Unit tests exercise the actual verification module with an isolated Firebase SDK fixture, same-app protection, safe errors, token refresh, no generation after failed verification, cancellation/deadline and production build guards.

These fixtures do not prove live reCAPTCHA registration, real AI responses or hosted C execution. The pre-existing standalone gateway/Judge0 configuration remains separate; see [c-runner-hosting.md](c-runner-hosting.md). Existing GitHub/Codeforces integration behavior is preserved; see [practice-integrations.md](practice-integrations.md).
