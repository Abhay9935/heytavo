# Workspace quality follow-up

Date: 25 October 2026 (Asia/Kolkata). Scope: the existing DevMentor AI application, following the reported cloud-project and Error Center failures. The original React/Vite/Express/Firebase architecture and screen registry remain in place.

## Root causes and fixes

| Problem | Root cause | Change |
| --- | --- | --- |
| Project deletion failed | An atomic batch deleted optional blueprint/workspace/scan/chat documents even when absent. Owner-based delete rules reject nonexistent documents, cancelling the entire batch. | Verify ownership, query existing owned dependencies, delete only returned documents, and remove metadata after cleanup succeeds. |
| Repeated deletion could close the next confirmation | Completion of a previous asynchronous deletion could clear a newer dialog, while other project actions remained enabled. | Guard completion against the candidate ID, disable project actions during writes, and close modal backdrops only on an intentional outside pointer-down. |
| Large-project deletion failed | One batch could exceed Firestore's 500-write limit. | Cleanup uses batches of at most 400 writes; failures leave metadata available for a retry. The last dependencies and metadata are deleted together. |
| Deleted local projects could reappear | Recovery caches and pending loads lacked a durable record of acknowledged deletions. Nested draft keys and sessionStorage were not fully cleared. | After cloud success, clear project-scoped local/session caches, retain account-scoped deletion tombstones, filter stale recovery results, notify other tabs through storage events, and preserve or replace the selection as appropriate. |
| Whole project list failed when one blueprint was missing | Direct reads of nonexistent owner-protected blueprints failed before `exists()` could be checked. | The previous fix joins owner-scoped project/blueprint queries and retains metadata with an honest missing-blueprint state. This follow-up requests server results explicitly, rather than treating offline SDK cache reads as fresh cloud data. |
| Cross-project state writes were insufficiently constrained | An `ownerId` check alone allowed a user to attach a document bearing their own UID to another user's project ID. | Blueprint/progress/prompt/workspace/chat/scan writes additionally verify ownership of the referenced project. `getAfter` supports atomic project-plus-blueprint creation. Private reads remain owner scoped. |
| Error Center could hide failed resolutions | It removed errors locally before cloud persistence and did not listen for hydrated activity updates. | Wait for resolution persistence, retain active errors on failure, show retry feedback, and subscribe to activity changes. Manual errors wait for the durable write before clearing the input. |
| Account-wide error resolutions were device-only | No-project resolutions lived solely in localStorage. | Store account resolutions in the private `users/{uid}` document; selected-project resolutions remain in `projectWorkspaceState`. No sentinel project document is requested. |
| General screens displayed raw Firebase errors | Exception strings were rendered directly in many catch handlers. | Central error translation retains console diagnostics and displays friendly recovery instructions in project loading, authentication, notifications, profile/settings, AI and production workflows. Error Center's recorded evidence remains technical by design. |
| QA and release checklists showed false saved progress | UI/cache/activity updates preceded cloud writes. | Await cloud acknowledgement, disable controls during loading/saving, retain prior state on failure, and provide retry controls. Deployment counts only real checklist indices. |
| Prompt Studio could claim a failed save succeeded | The service swallowed write failures, and generated prompts were never loaded into a saved list. | Propagate failures, retain the prompt for retry, reset saved state for new contracts and load the latest 30 contracts with an owner/project-scoped indexed query. |
| Profile/settings could overwrite cloud data after a failed read | Default forms remained saveable after loading failed. | Disable saving until data loads successfully and offer a retry. |
| Duplicate workspace branding consumed sidebar space | A second large logo/header repeated the main application brand. | Remove that block, move Search and Active Project upward, and retain all section groups and the main header brand. |
| Sidebar and dialogs lacked keyboard containment | The drawer was only visually hidden and did not trap/restore focus or lock scrolling. | Tablet/phone drawer uses inert closed content, dialog semantics, Escape/backdrop/close controls, focus trapping/restoration and scroll lock. Project edit/delete and notification dialogs reuse the focus behavior. |
| Landing core styles conflicted with the sidebar | Both used the global `.dm-core-status` selector. | Give the sidebar status its own class. Hero core styling no longer leaks into the workspace footer. |

Deletion cleans existing blueprints, roadmap progress, generated prompts, workspace verification/error-resolution/Lab history, repository scans and AI conversations. Account activity and trusted notifications remain private historical records; they cannot recreate a project. There are no project subcollections in the current application schema. Future project subcollections need an explicit cleanup path; the browser does not pretend to recursively delete unknown data.

## Mentor AI Lab

The existing Draft Workspace, Structured JSON Lab, Prompt Evaluator and Error Decoder are retained. The default workspace adds:

- Named experiments with goal, selected project, ten task types, prompt, expected output, constraints and test input.
- Independent Prompt A/B runs with visible outputs and user evaluations for correctness, usefulness, clarity, completeness, safety and relevance.
- Editable notes, local draft recovery and the latest ten cloud experiments per account/project. History reports dates, project, result status and actual user scores; it invents no evaluation scores.
- Transactional history merging, preserving concurrent experiments from different tabs/devices and unrelated QA/Error Center state.
- A real Improve with Mentor AI request. Missing model configuration and failed requests remain failures instead of becoming fabricated experiment results.
- Result actions: Copy, Save, Apply to project, Send to Mentor AI Chat, Convert to Feature, Convert to Roadmap Task and Try Again. The legacy tools receive the same actions.
- Apply saves the reviewed result to the project's Prompt Studio library. Roadmap conversion creates reviewable work; neither action claims to modify repository files or deploy code. A/B variants have separate result IDs, and repeat task conversion does not duplicate work.
- UTF-8 byte-bounded inputs/history/output (up to ten experiments within a 512 kB history budget), disabled concurrent controls and request cancellation when leaving the Lab. Firebase web configuration remains client-side; private model keys remain on the server.

## Landing and responsive UI

The headline and CTA hierarchy remain: **Build software with an AI engineer.**, Start Building, Explore DevMentor and See Live Workflow. The hero now uses an extruded SVG DM mark with a metallic surface, glass depth, a cyan/violet nucleus, thin orbits, deliberate connected labels and a six-degree maximum pointer tilt. No WebGL dependency was added. Core animations pause when hidden/off-screen and honor reduced-motion settings.

The landing description identifies developers and learners and explains the immediate workflow. Navigation supports anchor highlighting and mobile Escape handling. The pipeline wraps on narrow screens. Workspace bottom navigation is limited to workspace screens. Lab guidance is expandable so the experiment form is easier to reach.

Viewport matrix: **360, 390, 430, 768, 1024, 1280, 1440, 1920 px**. Screenshots cover Landing, Dashboard, Error Center, Lab, Architecture Hub, Build With DevMentor, Profile and Settings at 360 and 1440 px. The controlled browser suite also checks every canonical screen at all eight widths for document overflow. Screenshots and machine-readable results are local artifacts under `.debug/` and are not committed.

## Verification

The reproducible checks are:

```bash
npm install
npm run lint
npm test
npm run build
npm run test:browser
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run test:firestore
```

The Firestore suite uses the real local emulator and deployed-rule semantics, with no live production data. It reproduces the original missing-document read/delete failures; tests sparse/full projects, 505 dependent records, repeat deletion, fresh authenticated sessions, atomic creation, concurrent Lab history, and ownership denial for signed-out/other-account callers. It covers projects, blueprints, progress, prompts, workspace state, conversations, scans, notifications, published updates, profiles, activities and academy data.

The browser suite uses isolated test authentication, cloud services and model responses. These doubles never enter `npm run dev` or the production bundle. It checks routing/history, empty/corrupt data, creation/deletion and refresh, stale-cache recovery, failed/successful saves, Lab history/comparisons/handoffs, Error Center persistence, QA/release state and keyboard access. It is not proof of live Google sign-in or Gemini availability.

See [technical-audit.md](technical-audit.md#screen-checklist) for all 36 canonical screen IDs, their actual component mappings and two legacy aliases. The screen registry/import regression suite checks those mappings against the renderer.

## External configuration and limits

- The configured frontend and server Firebase project IDs match. The available Admin credential file contains no usable service-account or refresh credential, and no Firebase CLI token or cached login is available. Therefore live rules were not inspected or deployed and real account data was not modified administratively.
- A server Mentor AI key is present in this environment; its value is not printed or included in client assets. Live generation still needs a real signed-in user's token and a working provider connection, so provider output is not certified by the controlled tests.
- Deploy the reviewed rules/indexes to the intended Firebase project with a Firebase account authorized for it. See [firebase-troubleshooting.md](firebase-troubleshooting.md).
- Legacy documents missing `ownerId`, or carrying another UID, require a verified privileged ownership repair. The client deliberately cannot claim them. Do not make collections public or guess their owner.
- Firebase Google provider/authorized domains and privileged server notification credentials must be configured in the real deployment. A project's real Google session is required for final live sign-in testing.
- A device that is offline cannot discover deletions made elsewhere until it reconnects. Confirmed deletions on this browser are tombstoned even during offline recovery; successful server results always replace recovery caches.
- The Firebase vendor chunk still exceeds Vite's 500 kB advisory threshold. Lazy screen loading and type checks remain enabled. Practice execution continues to support JavaScript sample tests; a secure remote judge is still required for other languages and hidden tests.

Work was performed in `/workspace/devmentor-ai`. The user's Mac desktop folder is not mounted here; pulling the GitHub commit and restarting Vite is necessary there.

## Verified results

```text
Total screens tested: 36 canonical screens (108 data-state cases)
Working: 36 in controlled browser checks
Fixed: 20 screens with direct changes, included in Working
Crashing: 0 observed
Incorrect routing: 0 observed
TypeScript: PASS
Lint: PASS (tsc --noEmit)
Tests: PASS (five suites, browser interactions and Firestore emulator)
Production build: PASS
Dependency advisories: 0
```

The full browser matrix passed all eight widths. After the final byte-limit and pipeline-legibility adjustments, focused Lab/workspace interactions, Unicode/rules regression checks and a separate eight-width development landing check were rerun. Production Express served HTML, returned 404 for unknown API/chunk paths and returned 401 for an unauthenticated private API request. The deliberately rejected save/access tests retain technical diagnostics; there were no unexpected browser exceptions or console errors.

“Fixed” below identifies direct screen/landing changes in this follow-up; “Working” identifies screens that passed with shared changes. Both statuses refer to the controlled tests. **Live Firebase rules deployment, Google account sign-in and real Gemini responses remain unverified for every affected screen**, as explained above.

| Screen ID | Screen | Component | Result |
| --- | --- | --- | --- |
| `landing` | Home | `LandingScreen` | Fixed |
| `login` | Sign In | `LoginScreen` | Working |
| `create_project` | Create Project | `CreateProjectScreen` | Fixed |
| `dashboard` | Dashboard | `DashboardScreen` | Working |
| `architecture_spec` | Architecture Hub | `ArchitectureSpecScreen` | Working |
| `specification` | Specification | `SpecificationScreen` | Working |
| `pages_planner` | Required Pages | `PagesPlannerScreen` | Working |
| `frontend_planner` | Frontend | `FrontendPlannerScreen` | Working |
| `backend_planner` | Backend & APIs | `BackendPlannerScreen` | Working |
| `database_planner` | Database | `DatabasePlannerScreen` | Fixed |
| `auth_planner` | Authentication | `AuthPlannerScreen` | Working |
| `uiux_planner` | UI/UX | `UIUXPlannerScreen` | Working |
| `learn` | Learn | `AcademyScreen` | Working |
| `practice` | Practice | `PracticeScreen` | Working |
| `projects` | Projects | `ProjectsScreen` | Fixed |
| `skills` | Skills | `SkillGalaxyScreen` | Working |
| `profile` | Profile | `ProfileScreen` | Fixed |
| `achievements` | Achievements | `AchievementsScreen` | Working |
| `analytics` | Analytics | `AnalyticsScreen` | Working |
| `settings` | Settings | `SettingsScreen` | Fixed |
| `ai_tools` | AI Tool Finder | `AIToolsAdvisorScreen` | Fixed |
| `ai_copilot` | Mentor AI Chat | `AICopilotScreen` | Fixed |
| `ai_lab` | Mentor AI Lab | `AIInnovationLabScreen` | Fixed |
| `prompt_generator` | Prompt Studio | `PromptGeneratorScreen` | Fixed |
| `build_guide` | Build With DevMentor | `BuildGuideScreen` | Working |
| `roadmap` | Development Roadmap | `RoadmapScreen` | Fixed |
| `security` | Security Controls | `SecurityScreen` | Fixed |
| `testing` | QA Execution | `TestingScreen` | Fixed |
| `deployment` | Release Pipeline | `DeploymentScreen` | Fixed |
| `repository_health` | Repository Scanner | `RepositoryHealthScreen` | Fixed |
| `project_doctor` | Project Doctor | `ProjectDoctorScreen` | Working |
| `error_center` | Error Center | `ErrorCenterScreen` | Fixed |
| `feature_builder` | Feature Builder | `FeatureBuilderScreen` | Fixed |
| `vibe_workspace` | Vibe Workspace | `VibeWorkspaceScreen` | Fixed |
| `notifications` | Notifications | `NotificationsScreen` | Fixed |
| `whats_new` | What's New | `WhatsNewScreen` | Fixed |

Legacy aliases: `courses → learn` and `code_editor → practice` pass registry/import checks. They are not duplicate additional pages. Login also passes the signed-out controlled sign-in/deep-link flow.

## Files changed

- `.gitignore`
- `docs/technical-audit.md`
- `docs/firebase-troubleshooting.md`
- `docs/workspace-quality-audit.md`
- `firestore.indexes.json`
- `firestore.rules`
- `package.json`
- `scripts/browserAudit.ts`
- `scripts/notificationRulesTest.ts`
- `scripts/projectDeletionTest.ts`
- `scripts/projectLoadingTest.ts`
- `scripts/workspaceSmoke.ts`
- `server/assistantHandler.ts`
- `src/App.tsx`
- `src/components/Header.tsx`
- `src/components/Sidebar.tsx`
- `src/components/ai/ExperimentResultActions.tsx`
- `src/components/ai/ExperimentWorkspace.tsx`
- `src/components/landing/DevMentorCore3D.tsx`
- `src/components/landing/HeroSection.tsx`
- `src/components/landing/LandingNav.tsx`
- `src/components/notifications/NotificationPanel.tsx`
- `src/components/screens/AICopilotScreen.tsx`
- `src/components/screens/AIInnovationLabScreen.tsx`
- `src/components/screens/AIToolsAdvisorScreen.tsx`
- `src/components/screens/CreateProjectScreen.tsx`
- `src/components/screens/DatabasePlannerScreen.tsx`
- `src/components/screens/DeploymentScreen.tsx`
- `src/components/screens/ErrorCenterScreen.tsx`
- `src/components/screens/FeatureBuilderScreen.tsx`
- `src/components/screens/NotificationsScreen.tsx`
- `src/components/screens/ProfileScreen.tsx`
- `src/components/screens/ProjectsScreen.tsx`
- `src/components/screens/PromptGeneratorScreen.tsx`
- `src/components/screens/RepositoryHealthScreen.tsx`
- `src/components/screens/RoadmapScreen.tsx`
- `src/components/screens/SecurityScreen.tsx`
- `src/components/screens/SettingsScreen.tsx`
- `src/components/screens/TestingScreen.tsx`
- `src/components/screens/VibeWorkspaceScreen.tsx`
- `src/components/screens/WhatsNewScreen.tsx`
- `src/components/ui/Modal.tsx`
- `src/firebase/aiExperimentDocuments.ts`
- `src/firebase/aiExperimentService.ts`
- `src/firebase/authContext.tsx`
- `src/firebase/errorCenterService.ts`
- `src/firebase/firestoreService.ts`
- `src/firebase/projectDeletion.ts`
- `src/firebase/projectDocuments.ts`
- `src/firebase/projectLoader.ts`
- `src/firebase/projectWorkspaceStateService.ts`
- `src/hooks/useModalFocus.ts`
- `src/index.css`
- `src/styles/landing.css`
- `src/styles/sidebar.css`
- `src/utils/activityStore.ts`
- `src/utils/aiExperiments.ts`
- `src/utils/projectCache.ts`
- `src/utils/userFacingError.ts`
