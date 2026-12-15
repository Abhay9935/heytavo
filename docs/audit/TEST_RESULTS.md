# Verification record

The work used an isolated Git worktree based on `c0fc9e5`, Node 24.22.3 and npm 11.19.1. The original checkout and its Firebase deployment were left unchanged. The audit branch includes a clean dependency installation. Tests used synthetic projects and dummy emulator accounts. Read-only checks against the two user-provided hosts are listed separately.

## Results

| Check | Observed result | What the result covers |
|---|---|---|
| `npm ci` | Passed | Clean installation of 334 packages. npm printed a deprecation and install-script notices. |
| `npm run lint` | Passed | TypeScript no-emit check. The repository does not run a separate style linter in this command. |
| `WORKSPACE_SANDBOX_IMAGE=node:24-bookworm-slim npm run test` | Passed | All ten groups in the default suite, including the extra workspace, repository and verifier assertions. The locally prepared gVisor image ran the fixture. |
| `npm run build` | Passed | Includes `npm run build:client` and server bundling. Warnings for large chunks and possible future native Vite configuration loading remain. |
| `npm run test:landing` | Passed | Production assets, tour links, keyboard skip, motion changes, mobile navigation, two CTAs, 34 feature demos, deferred downloads and navigation after an intentionally failed module import. |
| `npm run test:browser` | Passed | Chromium fixture suite for 33 screens, three data modes, eight populated widths and multi-step interactions. [Recorded matrix](evidence/browser-matrix.json). |
| `AUDIT_WORKSPACE_LOOP_ONLY=1 npm run test:browser` | Passed | Studio North model setup, failing checks, Mentor advice, approved retry, review, apply, prompts, export and a manual route when the API is absent. Synthetic responses only. |
| `FIRESTORE_EMULATOR_HOST=127.0.0.1:18491 npm run test:firestore` | Passed | Real rules loaded into an isolated Firebase emulator. Owner isolation, 505 dependents, 102 notices, stale edits and denied direct access to server-owned documents. Expected denials appeared in logs. |
| `npm audit --omit=dev --json` | Passed after remediation | Eight affected production package entries at baseline, zero after. [Registry evidence](evidence/dependencies.json). |
| Standalone Node restart with K_SERVICE | Passed for startup | Local landing returned 200 HTML. Missing API route returned 404 JSON. The model route returned 503 JSON with no production Firebase Admin setup. This demonstrates routing and fail-closed behavior, not a usable model. |
| Public browser matrix | Passed | [Chromium 156, Firefox 157, WebKit 27.2](evidence/browsers.txt) at 320, 375, 390, 768, 1024, 1440 and 1920 CSS pixels. |
| Lighthouse 13.8 | Measured | [Three runs per build](evidence/lighthouse-summary.json). Landing Performance and LCP missed the targets. INP was not measured. |
| `npm run test:native-examples` | Passed | All 54 trusted C and C++ lesson examples produced the documented output. |
| `npm run test:native:docker` | Passed | Real compiler fixtures with container resource and isolation limits. |
| Native execution gateway Docker image | Passed after correction | Fixed the service name in the health response. Two starts exceeded 10 seconds. The final local run allowed 90 seconds for startup, with identical assertions for identity, user, CORS and token rejection. |
| `git diff --check` | Passed | Whitespace and patch consistency. |

[Selected command output](evidence/checks.txt) retains results and controlled failure context without full stack traces.

## Browser coverage

The primary Chromium harness visits all registry routes with empty, malformed and populated project data. For populated projects it checks 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px. Empty and malformed projects use 1440 px. Separate checks cover first use at 320 and 375 px. Login has a separate signed-out journey because a signed-in visit redirects to Dashboard. The [screen map](WEBSITE_AUDIT.md) lists the routes.

Tests cover sidebar destinations, search, redirects, Back/Forward, reload, project selection, local drafts, saved and unsaved project plans, staged failures, storage denial, recovery after deletion, feature acceptance, AI Lab, error resolution, QA and release persistence. Additional checks cover a protected prompt link through sign-in, theme changes, analytics opt-out, a failed attached Mentor turn followed by one explicit retry, modal focus and a guest plan resumed alongside an earlier account draft.

The cross-engine sweep used separately launched headless Playwright browsers with touch simulation. At each width it checked the public heading, artwork and content width after fonts settled. At phone width it exercised keyboard menu open/close, tour anchors, the simulated failed check and Mentor retry, then New Project and Login. Chrome and Firefox measured 320 px of available width at the smallest size. WebKit reserved six pixels for its scrollbar. All three reported zero page errors and unsuccessful local requests in this focused sweep. The full signed-in matrix ran in Chromium only.

The environment lacked WebKit libraries. Required Debian libraries were unpacked in an isolated temporary directory and loaded locally. Firefox's content-process sandbox could not create a user namespace in this container. Its isolated local fixture used a test-only launcher setting. No application authentication, App Check or production policy was changed. Browser-engine tests do not establish native Safari or iOS compatibility.

## Failures and retests

- An early browser run used an external dependency symlink that blocked font requests in Vite. A clean installation resolved this. A playbook check also raced a message-prefill effect. It now waits for the populated composer and still asserts the expected task context.
- Type checking caught an implicit callback type during implementation. The corrected source passed subsequent runs.
- A synthetic theme test initially changed the stored mode after mount without triggering a color change. It now loads the saved mode under dark emulation, then changes to light and back. A separate initial test matched two project buttons and was scoped to the hero.
- Initial WebKit comparison used the requested viewport instead of client width. Measuring the actual content area exposed a genuine six-pixel difference at 320 px. The body minimum was corrected. All seven WebKit widths fit on rerun.
- The notification fixture verified that only one write was pending and that a partial failure remained visible after reconciliation. The emulator confirmed actual bulk writes. The Mentor service tests used blank responses with measured usage. The runner preflight covers an invalid image name and an available gVisor image. The attempt counter adjustment received code review.
- The general suite deliberately records save failures, unavailable storage and controlled API errors. These expected cases are distinguished from unexpected console errors. The selected failure and pass lines are preserved alongside the screen matrix.

## Limits of the evidence

The two published frontends returned 200 HTML at the landing URL and at the workspace models path. See the [HTTP responses](evidence/hosting.txt). No external account was changed. No live OAuth exchange, Google account creation or recovery, real attestation, provider billing, email delivery, hosted checkout, push, production load, or real multi-device synchronization was exercised. Some race fixes, including late repository hydration, received source review and related service tests without a separately timed end-to-end replay.

The audit does not claim every button or link was exercised. The public sweep checked its own requests, and the suite verified selected navigation and form behavior. No exhaustive link crawl, long-lived memory study, screen-reader session, physical-device lab or field percentile was completed. The restricted-storage exercise initially failed because a test fixture read from blocked local storage. It passed after moving the fixture to session storage and keeping the restriction in place.
