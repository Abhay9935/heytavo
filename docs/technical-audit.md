# DevMentor AI technical audit

Audit date: 2026-10-25 (Asia/Kolkata). Changes were made in `/workspace/devmentor-ai`, the cloud checkout. The Mac directory `/Users/abhaykumar/Desktop/devblueprint-ai` is not mounted here; it was not changed directly.

The React/Vite, custom screen navigation, Express, Firebase, existing screens and visual system are retained. No features were removed, and no placeholder pages or authentication bypasses were added to the application.

The latest Firebase/deletion/Lab/landing follow-up, screen statuses, changed files and deployment instructions are in [workspace-quality-audit.md](workspace-quality-audit.md). The evidence below also documents the preceding navigation audit.

## Results and limits

```text
Total screens tested: 36 canonical screens, plus 2 legacy aliases
Working: 36 in the controlled browser audit
Crashing: 0 observed
Incorrect routing: 0 observed
Build status: PASS
TypeScript status: PASS
```

The browser tests use an isolated Vite server with test authentication, project persistence, AI responses and font requests. Normal development and production builds retain their real Firebase/API implementations. The counts above describe the tested application behavior, not live Google sign-in or live provider availability. Live Firebase and Gemini flows could not be verified without project configuration and credentials.

## Bugs found and fixes

| Area / affected screens | Root cause and resulting fix |
| --- | --- |
| All section navigation, refresh and Back/Forward | Screen changes lived only in React/localStorage. Added URL/history synchronization and popstate handling, canonical IDs, preserved history state, and exhaustive screen resolution. Unknown IDs no longer fall through to Dashboard. |
| Practice refresh | Its filter URL writer discarded `screen` and browser history metadata. It now retains both. |
| Login and protected deep links | Navigation to Login lost the intended target, and LoginScreen raced App's auth observer. The observer now owns destination restoration; private components do not mount before auth resolution. |
| Many project-dependent tabs appeared identical | They shared the same anonymous project-required panel. Empty states now identify the requested section and offer Create/Select Project. Skill Galaxy and Error Center remain accessible without a project. Existing component mappings were distinct; this was not a set of unrelated screens mapped to one component. |
| Sidebar, architecture/planner screens, Dashboard and other project views | Partially persisted blueprints could have missing nested objects, null arrays or malformed items. Shared account-aware normalization supplies empty structures and validates actual records without inventing features or progress. Header/sidebar receive only the current account's projects. |
| Sidebar, AI Tool Finder, Mentor AI Lab, Vibe Workspace | Parsed JSON was assumed to have the expected shape. Values such as `null` or `[null]` caused property access or list-method crashes. Cached values now receive shape checks. Unavailable/quota-limited browser storage has a session fallback instead of crashing the UI. |
| Project list and cached recovery | Firestore read errors were returned as an empty successful list, preventing the recovery path. Failures now reach the cached recovery path with a retry notice. Successful empty reads clear the obsolete cache so deleted projects do not reappear. |
| Roadmap, Feature Builder and project editing | UI changes and success events preceded asynchronous persistence; rejected saves could become unhandled promises. Save completion is awaited, failures remain visible, edits stay available, and roadmap changes are committed to UI/cache only after persistence. Only changed progress records are mirrored. |
| Project deletion / switching | Deleting any project selected the first remaining project; deleting the active project also remounted Projects and lost its notice/filter state. Inactive deletion now preserves selection. Global screens retain their state, while project-specific screens reset for the selected project. |
| AI history and learning/practice persistence | Optional nested fields were written as `undefined`, which Firestore rejects. These writes now use the sentinel-preserving Firestore serializer. |
| Feature Builder | AI JSON was accepted without checking required arrays/fields, so a syntactically valid incomplete object could crash rendering. Added validation, an explicit structured server response contract, a suitable output budget, and clear handling when only local chat fallback is available. |
| Mentor AI Lab / Vibe Workspace requests | Clients sent source excerpts longer than the server's 3,000-character limit. The bounded assistant input limit now supports those existing workflows. Invalid JSON bodies, arrays and null bodies receive validation errors. |
| Learn / Practice command-palette targets | Selecting content while already in that section did not remount it or consume its pending target. Content-target events now update the current section; course/lesson links also survive refresh. |
| Vibe Workspace in production | The inherited production CSP rejected its intended inline preview script. A per-response nonce enables that sandboxed script while preserving the application's script policy. Project text is HTML-escaped in starter markup. |
| Missing production assets and API paths | SPA fallback returned HTML for missing JavaScript chunks and unknown/method-mismatched API requests. Assets now return 404; APIs return JSON 404/405; HTML uses no-store to reduce stale deployment entry points. |
| Notifications and Error Center | Failed notification mutations could reject event handlers. They now show errors. Resolved-error activity is no longer listed as a new unresolved error, and boundary diagnostics are scoped to the account/project. |
| Phone notifications | A fixed panel inside the header's backdrop-filter containing block made Close unclickable. The mobile panel now uses a portal. The 360px close/export interaction passes. |
| Export, color copy and photos | Clipboard writes could reject while showing success; shared fallback handling now reports actual copy results. Broken remote avatars show initials. Export actions wrap on small screens. |
| Settings data clearing | Broad key matching could clear unrelated/account data and missed current draft prefixes. Clearing now targets the signed-in account's supported cache keys. |
| Optional Firebase state documents | Rules requiring `resource.data.ownerId` denied reads before QA/history/repository documents existed. Local rules now permit owner-scoped missing-document gets while retaining ownership checks for existing data. Emulator regression tests now pass; the project-loader follow-up below covers the reported permission errors. |

A central screen registry supplies component loaders, titles, parent destinations, access policy and project requirements. The prop-specific renderer remains in App and is checked against that registry. All dynamic import paths and named exports were checked. Lazy loading remains enabled.

The sidebar headings **AI-Assisted Workflow** and **Production Readiness** are intentionally collapsible groups, not additional screen IDs. Their existing destinations remain separate: Build With DevMentor / Mentor AI / Prompt Studio and Repository Scanner / Security / QA / Release Pipeline. They were not replaced with artificial overview pages.

## Validation

| Check | Result |
| --- | --- |
| npm install | PASS; added playwright-core as a development dependency for repeatable browser tests. Existing dependency versions and platform metadata were preserved. |
| npm run lint | PASS (`tsc --noEmit`) |
| npm test | PASS: existing regression, notification and academy suites plus new application regression checks |
| Academy validation | 32 courses, 623 lessons, 2,350 practice problems |
| npm run build | PASS: Vite client and esbuild server |
| npm run test:browser | PASS: 108 render cases across populated, empty and malformed project data; 36 screens checked at 1920, 1440, 1280, 1024, 768, 430, 390 and 360px |
| Navigation and interaction checks | PASS: every sidebar destination, browser Back/Forward, refresh, protected destination restoration, project switching, separate drafts, creation/deletion, failed and successful roadmap saves, malformed feature responses, feature acceptance, lesson refresh, mobile drawer/notifications/export, restricted storage |
| Production HTTP/browser checks | PASS: actual Express startup, landing render, sandbox script under CSP, protected API configuration response, missing asset 404, unknown API JSON 404 and wrong-method JSON 405 |
| npm audit | PASS: zero advisories across production and development dependencies |
| git diff --check | PASS |
| Firestore emulator ownership/rules suite | PASS in the follow-up: project loading, missing blueprints, owner-only optional state, cross-account denial and notification rules. The official Google Cloud SDK emulator archive was downloaded from dl.google.com and SHA-256 verified. |

The successful browser run recorded zero unexpected page exceptions or console errors. An intentionally rejected save is tested separately and expected to log its failure while displaying a useful UI error. The unconfigured Firebase warning is expected until real configuration is supplied.

Remaining build warning: a Firebase client chunk is larger than Vite's 500 kB advisory threshold. Build/type checking remain enabled and pass. No blanket warning/error suppression was introduced.

## Screen checklist

The following existing screen IDs resolved to their own intended components and rendered in the browser audit. Login was also exercised signed out, followed by destination restoration. The authenticated Login-to-Dashboard redirect is intentional.

| Screen ID | Resolved component | Browser result |
| --- | --- | --- |
| `landing` | `LandingScreen` | PASS |
| `login` | `LoginScreen` | PASS |
| `create_project` | `CreateProjectScreen` | PASS |
| `dashboard` | `DashboardScreen` | PASS |
| `architecture_spec` | `ArchitectureSpecScreen` | PASS |
| `specification` | `SpecificationScreen` | PASS |
| `pages_planner` | `PagesPlannerScreen` | PASS |
| `frontend_planner` | `FrontendPlannerScreen` | PASS |
| `backend_planner` | `BackendPlannerScreen` | PASS |
| `database_planner` | `DatabasePlannerScreen` | PASS |
| `auth_planner` | `AuthPlannerScreen` | PASS |
| `uiux_planner` | `UIUXPlannerScreen` | PASS |
| `learn` | `AcademyScreen` | PASS |
| `practice` | `PracticeScreen` | PASS |
| `projects` | `ProjectsScreen` | PASS |
| `skills` | `SkillGalaxyScreen` | PASS |
| `profile` | `ProfileScreen` | PASS |
| `achievements` | `AchievementsScreen` | PASS |
| `analytics` | `AnalyticsScreen` | PASS |
| `settings` | `SettingsScreen` | PASS |
| `ai_tools` | `AIToolsAdvisorScreen` | PASS |
| `ai_copilot` | `AICopilotScreen` | PASS |
| `ai_lab` | `AIInnovationLabScreen` | PASS |
| `prompt_generator` | `PromptGeneratorScreen` | PASS |
| `build_guide` | `BuildGuideScreen` | PASS |
| `roadmap` | `RoadmapScreen` | PASS |
| `security` | `SecurityScreen` | PASS |
| `testing` | `TestingScreen` | PASS |
| `deployment` | `DeploymentScreen` | PASS |
| `repository_health` | `RepositoryHealthScreen` | PASS |
| `project_doctor` | `ProjectDoctorScreen` | PASS |
| `error_center` | `ErrorCenterScreen` | PASS |
| `feature_builder` | `FeatureBuilderScreen` | PASS |
| `vibe_workspace` | `VibeWorkspaceScreen` | PASS |
| `notifications` | `NotificationsScreen` | PASS |
| `whats_new` | `WhatsNewScreen` | PASS |

Legacy aliases: `courses` → `learn`; `code_editor` → `practice`. These intentional aliases are normalized before rendering.

## Repeatable checks

```bash
npm ci
npm run lint
npm test
npm run build
npm run test:browser
```

The browser suite defaults to `/usr/bin/chromium`. Set `CHROMIUM_EXECUTABLE` to an installed Chrome/Chromium binary on another machine. It uses port 3300 and does not modify real Firebase records or invoke a live model.

Generated local evidence is saved in ignored `.debug/application-audit.json` (screen headings, project-data modes, viewport coverage, timestamp and error list) and `.debug/mobile-notification.png`. The screen sweep is automated browser verification with code tracing; it is not a claim that every possible provider response, data set or timing was manually tested.

Run the rule and project-loading tests against a demo emulator, never production:

```bash
npx firebase-tools emulators:exec --only firestore --project demo-devmentor-audit 'npm run test:firestore'
```

## External configuration still needed

- Supply the actual Firebase Web App `VITE_FIREBASE_*` values for `devblueprint-ai-abk-1022`, the matching server project ID, and the app's authorized sign-in hostname. Real Google Sign-In/session persistence and Firestore reads/writes remain unverified.
- Supply server-only `MENTOR_AI_API_KEY` or `GEMINI_API_KEY` for live model requests. No privileged key was added to browser code or logs.
- Production revocation checks and Firestore Admin notification operations need supported Google runtime credentials. No credentials or authentication were fabricated or disabled.
- The rule and project-loading suites now pass using the official Google Cloud SDK emulator from `dl.google.com`. The follow-up query fix is also tested with older owner-only rules. Live rules have not been deployed or inspected: the provided Google credential file has no usable credential fields. If a real owner query is denied, an authorized Firebase administrator must check the deployed policy.
- The existing isolated hidden-test judge and optional email-delivery service are not configured. Their existing honest unavailable states remain; sample JavaScript execution and the normal application were preserved.

## Follow-up: reported cloud-project and Error Center failures

The earlier fixture-only browser checks did not exercise real Firestore authorization. This follow-up reproduces the reported failure path against an actual local Firestore emulator and the repository rules.

The old loader successfully queried owned projects, then performed `getDoc(blueprints/bp_<id>)` for every project. A nonexistent blueprint fails the owner-only rule before `exists()` can be checked. That rejection aborted the complete list, leaving all dependent screens without an active project.

`loadOwnedProjects` now queries owned blueprint records and joins them to the owned project metadata. A missing blueprint keeps its project listed with an explicit `missing` status and empty sections. Available blueprints remain unchanged. A genuine denial of the projects or blueprints query still fails visibly and identifies which collection was denied; no rule is weakened and no unowned document is read.

Optional QA/deployment state, conversations and repository scans now use owner-and-project queries. Empty query results represent new-project state safely, including under the older owner-only rules. Error Center uses local account-wide resolution state when no project is selected; it does not address a fake project document using the no-project sentinel.

New verification:

- Reproduced permission denial on a missing blueprint after a successful project-list query.
- Loaded both the complete project and metadata for the project missing its blueprint.
- Preserved saved blueprint content, canonical roadmap completion and legacy mirrored progress.
- Verified denied access to another account's projects, blueprints and optional state.
- Verified optional reads against older owner-only rules, including missing documents.
- Verified an account with no projects does not query blueprint data unnecessarily.
- Added a browser assertion that global Error Center makes no project-state call.
- Isolated Firebase configuration in the browser test server, so configured live credentials cannot send fixture users to the live database.

Use `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run test:firestore` once the local emulator is running. Expected permission-denied logs in negative authorization tests do not indicate a failed test.

Follow-up implementation and tests: `src/firebase/projectLoader.ts`, `src/firebase/projectDocuments.ts`, `src/firebase/firestoreService.ts`, the three optional-state services, `src/components/screens/ErrorCenterScreen.tsx`, `src/App.tsx`, `src/data/emptyProject.ts`, `src/types/blueprint.ts`, `scripts/projectLoadingTest.ts`, `scripts/browserAudit.ts` and `package.json`.

## Files modified

The following list includes all implementation, configuration and test changes. Generated builds, dependency installations and browser evidence are ignored outputs.

- [docs/technical-audit.md](../docs/technical-audit.md)
- [firestore.rules](../firestore.rules)
- [package-lock.json](../package-lock.json)
- [package.json](../package.json)
- [scripts/applicationSmoke.ts](../scripts/applicationSmoke.ts)
- [scripts/browserAudit.ts](../scripts/browserAudit.ts)
- [scripts/notificationRulesTest.ts](../scripts/notificationRulesTest.ts)
- [server/adminNotificationHandlers.ts](../server/adminNotificationHandlers.ts)
- [server/apiHandler.ts](../server/apiHandler.ts)
- [server/assistantHandler.ts](../server/assistantHandler.ts)
- [server/index.ts](../server/index.ts)
- [server/notificationHandlers.ts](../server/notificationHandlers.ts)
- [server/repositoryAuditHandler.ts](../server/repositoryAuditHandler.ts)
- [server/requestValidation.ts](../server/requestValidation.ts)
- [src/App.tsx](../src/App.tsx)
- [src/components/ExportModal.tsx](../src/components/ExportModal.tsx)
- [src/components/Header.tsx](../src/components/Header.tsx)
- [src/components/Sidebar.tsx](../src/components/Sidebar.tsx)
- [src/components/copilot/CopilotDock.tsx](../src/components/copilot/CopilotDock.tsx)
- [src/components/navigation/NavigationChrome.tsx](../src/components/navigation/NavigationChrome.tsx)
- [src/components/notifications/NotificationPanel.tsx](../src/components/notifications/NotificationPanel.tsx)
- [src/components/screens/AICopilotScreen.tsx](../src/components/screens/AICopilotScreen.tsx)
- [src/components/screens/AIInnovationLabScreen.tsx](../src/components/screens/AIInnovationLabScreen.tsx)
- [src/components/screens/AIToolsAdvisorScreen.tsx](../src/components/screens/AIToolsAdvisorScreen.tsx)
- [src/components/screens/AcademyScreen.tsx](../src/components/screens/AcademyScreen.tsx)
- [src/components/screens/BuildGuideScreen.tsx](../src/components/screens/BuildGuideScreen.tsx)
- [src/components/screens/DeploymentScreen.tsx](../src/components/screens/DeploymentScreen.tsx)
- [src/components/screens/ErrorCenterScreen.tsx](../src/components/screens/ErrorCenterScreen.tsx)
- [src/components/screens/FeatureBuilderScreen.tsx](../src/components/screens/FeatureBuilderScreen.tsx)
- [src/components/screens/LoginScreen.tsx](../src/components/screens/LoginScreen.tsx)
- [src/components/screens/NotificationsScreen.tsx](../src/components/screens/NotificationsScreen.tsx)
- [src/components/screens/PracticeScreen.tsx](../src/components/screens/PracticeScreen.tsx)
- [src/components/screens/ProfileScreen.tsx](../src/components/screens/ProfileScreen.tsx)
- [src/components/screens/ProjectsScreen.tsx](../src/components/screens/ProjectsScreen.tsx)
- [src/components/screens/RepositoryHealthScreen.tsx](../src/components/screens/RepositoryHealthScreen.tsx)
- [src/components/screens/RoadmapScreen.tsx](../src/components/screens/RoadmapScreen.tsx)
- [src/components/screens/SettingsScreen.tsx](../src/components/screens/SettingsScreen.tsx)
- [src/components/screens/SkillGalaxyScreen.tsx](../src/components/screens/SkillGalaxyScreen.tsx)
- [src/components/screens/TestingScreen.tsx](../src/components/screens/TestingScreen.tsx)
- [src/components/screens/UIUXPlannerScreen.tsx](../src/components/screens/UIUXPlannerScreen.tsx)
- [src/components/screens/VibeWorkspaceScreen.tsx](../src/components/screens/VibeWorkspaceScreen.tsx)
- [src/components/ui/Avatar.tsx](../src/components/ui/Avatar.tsx)
- [src/data/emptyProject.ts](../src/data/emptyProject.ts)
- [src/firebase/academyService.ts](../src/firebase/academyService.ts)
- [src/firebase/aiConversationService.ts](../src/firebase/aiConversationService.ts)
- [src/firebase/authContext.tsx](../src/firebase/authContext.tsx)
- [src/firebase/firestoreService.ts](../src/firebase/firestoreService.ts)
- [src/firebase/projectWorkspaceStateService.ts](../src/firebase/projectWorkspaceStateService.ts)
- [src/firebase/repositoryScanService.ts](../src/firebase/repositoryScanService.ts)
- [src/firebase/serialization.ts](../src/firebase/serialization.ts)
- [src/navigation/screenRegistry.ts](../src/navigation/screenRegistry.ts)
- [src/navigation/useScreenNavigation.ts](../src/navigation/useScreenNavigation.ts)
- [src/utils/activityStore.ts](../src/utils/activityStore.ts)
- [src/utils/browserStorage.ts](../src/utils/browserStorage.ts)
- [src/utils/featurePlan.ts](../src/utils/featurePlan.ts)
- [src/utils/normalizeProject.ts](../src/utils/normalizeProject.ts)
- [src/utils/projectIntelligence.ts](../src/utils/projectIntelligence.ts)
- [src/utils/repositoryStorage.ts](../src/utils/repositoryStorage.ts)
- [src/firebase/projectLoader.ts](../src/firebase/projectLoader.ts)
- [src/firebase/projectDocuments.ts](../src/firebase/projectDocuments.ts)
- [scripts/projectLoadingTest.ts](../scripts/projectLoadingTest.ts)
- [src/types/blueprint.ts](../src/types/blueprint.ts)
