# Changes in the audit branch

All changes are relative to `c0fc9e5`. The [register](BUG_REPORT.md) describes the original behavior and affected lines. The [test results](TEST_RESULTS.md) distinguish end-to-end checks from narrower tests and source review.

## Implementation

| Tickets | Changed files | Reason |
|---|---|---|
| HT-24 | `package-lock.json` | Refresh compatible transitive resolutions, then verify with a clean installation and registry audit. No new runtime dependency was added. |
| HT-01, 25 | `server/index.ts`, `server/workspaceSandbox.ts`, `server/workspaceRuns.ts` | Start standalone services on their assigned port. Check for the configured image and registered gVisor runtime before calling the model. A failed readiness check releases the reservation and leaves all build attempts available. This check cannot guarantee the next container starts. |
| HT-02, 13, 18, 23 | `src/App.tsx`, `src/navigation/useScreenNavigation.ts`, `src/components/screens/{ProjectsScreen,DashboardScreen}.tsx`, `src/main.tsx` | Keep a project link through sign-in and record explicit selections in browser history. Resolve IDs against owned records. Make main content keyboard reachable and follow the active system theme. |
| Public entry | `src/main.tsx`, `src/App.tsx`, `src/components/navigation/ScreenBoundary.tsx` | Defer the workspace, Firebase and project modules on a first public visit. Share route state, loading and recovery UI. After the first workspace visit the app keeps its session when the user returns to the tour. A failed workspace import offers navigation in a fresh document so React can recover from a cached failure. |
| HT-03, 09 | `src/firebase/{firestoreService,projectLoader}.ts` | Require an existing project in the blueprint update batch and read legacy progress only for records that need it. |
| HT-04, 14 | `src/components/{ExportModal,Header}.tsx` | Reuse focus management for Export and keep the global search shortcut out of other dialogs. |
| HT-05 | `src/services/{workspaceTransport,workspaceRuns}.ts`, `src/components/playbook/WorkspaceBuild.tsx` | Apply a 15-second deadline to reads. Serialize polling and cancel obsolete reads. A write may already incur usage, so its timeout behavior stays unchanged. |
| HT-06–08 | `server/{notificationService,digestService}.ts`, `src/firebase/notificationService.ts`, `src/components/screens/NotificationsScreen.tsx` | Use atomic creation for deduplication, count actual deliveries, render the selected digest rows, chunk bulk reads into writes of 100, and preserve errors during reconciliation. |
| HT-10, 31 | `server/workspaceMentor.ts`, `src/components/screens/AICopilotScreen.tsx` | Reject blank replies after accounting for usage. Keep a failed message and image ready to resubmit in the current view. Persist a completed turn once. Unsent images stay in memory and are lost on navigation or reload. |
| HT-11, 12 | `src/services/repositoryAuditClient.ts`, `server/repositoryAuditHandler.ts`, `src/components/screens/RepositoryHealthScreen.tsx`, `src/firebase/repositoryScanService.ts` | Disclose incomplete file lists and fail on missing selected files. Bound browser reads and protect newer input and cached scans against late responses. |
| HT-15, 16 | `src/firebase/authContext.tsx`, `server/security.ts`, `src/App.tsx` | Synchronize the profile through the observer, keep protected operations closed on verification failures, distinguish service outages from invalid sessions and expose sign-out failures. |
| HT-17, 30 | `src/components/screens/{SettingsScreen,DashboardScreen}.tsx`, `src/firebase/developerProfileService.ts`, `src/utils/projectIntelligence.ts` | Describe the actual export. Apply the saved preference to the activity feed, recent ordering and activity-based next action. Hide optional insights during unconfirmed reads. Preserve QA and operational recovery. |
| HT-19, 33 | `src/components/bits/{GradientText,SpotlightCard}.tsx`, `src/styles/landing.css`, `src/index.css` | Stop nonessential movement, skip work for hidden cards, reuse the portrait artwork and let the page contract when a scrollbar takes space. |
| HT-20 | `scripts/siteMetadata.ts` | Let crawlers read the preview page's noindex directive. Public deployment metadata and access policy remain unchanged. |
| HT-21, 22 | `src/components/screens/CreateProjectScreen.tsx`, `src/components/discovery/discoveryStorage.ts` | Keep guest and account work separate through sign-in, save and resume. Defer selecting design images until sign-in. |
| HT-34 | `server/native/gateway.ts` | Align the health response with the current service name and existing Docker contract. |

## Regression coverage

- `package.json` adds three regression checks to existing test groups. New files under `scripts/` are `authVerificationSmoke.ts`, `workspaceTransportSmoke.ts` and `repositoryAuditSmoke.ts`.
- `scripts/browserAudit.ts` adds history, theme, consent, guest resume, dialog, sign-in and failed Mentor retry checks. Fixtures use local data. `scripts/productPlaybookBrowser.ts` waits for the populated message before checking its contents.
- `scripts/landingBrowser.ts` checks reduced motion, deferred workspace downloads and recovery after an interrupted workspace import.
- `scripts/{notificationRulesTest,projectDeletionTest,projectLoadingTest}.ts` cover bulk notifications, owner boundaries, stale writes and legacy read counts in the emulator.
- `scripts/{notificationSmoke,workspaceMentorSmoke,workspaceRunSmoke}.ts` exercise deduplication, digest alignment, empty answers, usage and runner readiness.

No Firebase rules, production secrets, deployment infrastructure or user records changed. The nine documents and their evidence are under `docs/audit/`.
