# HeyTavo design and cleanup review

All 34 registry entries were reviewed in Chromium with isolated data. The scope of the changes varies by page. Each row lists the code changed and the remaining limits. Workspace views inherit the shared theme. Some use existing components with revised styling. **The full nested-view and accessibility requirements remain partially complete.** No deployment, live billing, provider call with real credentials or user-data migration was performed.

## Evidence

The standalone HTML review includes 136 baseline images, 136 revised images and 9 nested workspace images. Choose a screen, theme and size to compare the two builds. The desktop viewport is 1440 × 960 and the phone viewport is 390 × 844. The light and dark settings can look identical on the public landing page. These are initial viewport captures. Some first views have no records, including Notifications and What’s New. Login uses a signed-out fixture. Frontend shows Overview before and Build Steps after. The newer Models capture uses a sample free catalog. The health response is simulated.

Run `AUDIT_DESIGN_ONLY=1 npm run test:browser` to regenerate the linked local images under `.debug`. The review checks document width at 320, 390, 640 and 1440 pixels. It covers pin and unpin, mobile guide selection, local amber persistence after navigation, route search and reset, the legacy clinic receipt, masked provider input and free-model navigation. Contact sheets and selected larger views were inspected. An image does not establish all interactions or accessibility states.

## Validation

- `npm run lint`, `npm run lint -- --noUnusedLocals`, `npm test`, `npm run build` and `npm run test:landing` passed. The production landing test includes 35 feature demos.
- `npm run test:browser` passed. The matrix covers empty, malformed and populated data. Populated widths are 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels.
- The focused design, guide and workspace loop runs passed. The loop exercised provider connection, failure recovery, build checks, prompt rewrite, export and the manual path without a workspace API. All provider behavior used fixtures.
- The guide smoke suite checks fresh and legacy clinics, an edited page, education and commerce, switching between fixtures, repeated task labels and fifteen instructions in one task. An additional test verifies that checking off a legacy clinic task preserves the saved plan except for the requested completion flag. The planning adapter updates the read view. JSON export preserves the stored project. Markdown uses the adapted blueprint.
- All seven legacy aliases remain unchanged. No authentication rules or storage identifiers were removed.
- Sample token contrast calculations gave 6.01 and 6.91 to one for white on the default button fills, 7.75 and 6.02 to one for muted text on panels, and at least 3.25 to one for strong field edges on the tested panel and raised backgrounds. These measurements do not cover every custom accent or composite background.
- The production build warned about large bundles and future Vite configuration compatibility. The tests use the current pinned toolchain.
- A separate 150-route fixture with long titles and 260-character path segments rendered without document overflow or page errors in Required Pages, Specification, Dashboard and Workspaces at 320, 640 and 1440 CSS pixels. Search selected the last route. The mobile picker truncates very long options while the detail wraps.
- Remaining verification includes true browser zoom at 200%, exhaustive long-input layouts, every nested dialog and empty or failure state, full WCAG contrast and assistive-technology testing, and persistence against real services. The 640 px viewport is a reflow check only.

## Screen checklist

| Screen and registered component | Changes | Nested views, retained behavior and limitations | Evidence |
| --- | --- | --- | --- |
| `landing` · LandingScreen | Headline, project CTA, sign-in and linked portfolio example | Tour, FAQ, menu and demo loop retained. Public hero keeps the space artwork. | [Desktop](../.debug/review/landing-1440-dark.jpg) [Light](../.debug/review/landing-1440-light.jpg) [Phone](../.debug/review/landing-390-dark.jpg) [Light](../.debug/review/landing-390-light.jpg) |
| `login` · LoginScreen | Narrower sign-in panel and tighter spacing | Guest return, Google button and recovery retained. Live provider excluded. | [Desktop](../.debug/review/login-1440-dark.jpg) [Light](../.debug/review/login-1440-light.jpg) [Phone](../.debug/review/login-390-dark.jpg) [Light](../.debug/review/login-390-light.jpg) |
| `create_project` · CreateProjectScreen | Discovery layout, corners and smaller labels revised | Recap, retries and resume use existing logic. Intro artwork retained. | [Desktop](../.debug/review/create_project-1440-dark.jpg) [Light](../.debug/review/create_project-1440-light.jpg) [Phone](../.debug/review/create_project-390-dark.jpg) [Light](../.debug/review/create_project-390-light.jpg) |
| `dashboard` · DashboardScreen | Resume project moved ahead of diagnostics and next task | Existing progress, activity, recent projects and empty state. | [Desktop](../.debug/review/dashboard-1440-dark.jpg) [Light](../.debug/review/dashboard-1440-light.jpg) [Phone](../.debug/review/dashboard-390-dark.jpg) [Light](../.debug/review/dashboard-390-light.jpg) |
| `project_overview` · ProductDashboard | Milestone leads into linked project stages and progress. Master prompt moved below | ClientJourney wraps project details and decisions. | [Desktop](../.debug/review/project_overview-1440-dark.jpg) [Light](../.debug/review/project_overview-1440-light.jpg) [Phone](../.debug/review/project_overview-390-dark.jpg) [Light](../.debug/review/project_overview-390-light.jpg) |
| `architecture_spec` · ArchitectureSpecScreen | Added linked request sequence using the shared planning view | ClientJourney and technical architecture. Optional service applicability needs review. | [Desktop](../.debug/review/architecture_spec-1440-dark.jpg) [Light](../.debug/review/architecture_spec-1440-light.jpg) [Phone](../.debug/review/architecture_spec-390-dark.jpg) [Light](../.debug/review/architecture_spec-390-light.jpg) |
| `specification` · SpecificationScreen | Goal and page disclosures pair stories with checks. Original legacy pages available for comparison | Data, contracts and quality views retained. Older pages can lack route-specific checks. | [Desktop](../.debug/review/specification-1440-dark.jpg) [Light](../.debug/review/specification-1440-light.jpg) [Phone](../.debug/review/specification-390-dark.jpg) [Light](../.debug/review/specification-390-light.jpg) |
| `pages_planner` · PagesPlannerScreen | Search, access filters, route picker, single detail and section jumps | Flow, data writes and validation shown. Section jumps keep all content on the page. | [Desktop](../.debug/review/pages_planner-1440-dark.jpg) [Light](../.debug/review/pages_planner-1440-light.jpg) [Phone](../.debug/review/pages_planner-390-dark.jpg) [Light](../.debug/review/pages_planner-390-light.jpg) |
| `frontend_planner` · FrontendPlannerScreen | Compact guide and ordered task instructions with no twelve-item cutoff | Build Steps captured. Component and route explorer available. Suggested files and a prompt disclosure now accompany supported tasks. | [Desktop](../.debug/review/frontend_planner-1440-dark.jpg) [Light](../.debug/review/frontend_planner-1440-light.jpg) [Phone](../.debug/review/frontend_planner-390-dark.jpg) [Light](../.debug/review/frontend_planner-390-light.jpg) [Workspace](../.debug/nested/frontend_planner.jpg) |
| `backend_planner` · BackendPlannerScreen | Suggested contracts labeled and index narrowed. Shared plan used | Service explorer, method, access, response and failures. No requests made to proposed services. | [Desktop](../.debug/review/backend_planner-1440-dark.jpg) [Light](../.debug/review/backend_planner-1440-light.jpg) [Phone](../.debug/review/backend_planner-390-dark.jpg) [Light](../.debug/review/backend_planner-390-light.jpg) [Workspace](../.debug/nested/backend_planner.jpg) |
| `database_planner` · DatabasePlannerScreen | Plan-aware schema and less prominent nested heading | Schema, fields, relationships and query advice retained. Wide schemas need further review. | [Desktop](../.debug/review/database_planner-1440-dark.jpg) [Light](../.debug/review/database_planner-1440-light.jpg) [Phone](../.debug/review/database_planner-390-dark.jpg) [Light](../.debug/review/database_planner-390-light.jpg) [Workspace](../.debug/nested/database_planner.jpg) |
| `auth_planner` · AuthPlannerScreen | Project-specific access guidance separates account settings | Existing role, lifecycle and access views. A full action-by-role matrix remains outstanding. | [Desktop](../.debug/review/auth_planner-1440-dark.jpg) [Light](../.debug/review/auth_planner-1440-light.jpg) [Phone](../.debug/review/auth_planner-390-dark.jpg) [Light](../.debug/review/auth_planner-390-light.jpg) [Workspace](../.debug/nested/auth_planner.jpg) |
| `uiux_planner` · UIUXPlannerScreen | Updated guide, design instructions and responsive state grid | Tokens, lessons, reference, library and challenges retained. Not every lesson or challenge inspected. | [Desktop](../.debug/review/uiux_planner-1440-dark.jpg) [Light](../.debug/review/uiux_planner-1440-light.jpg) [Phone](../.debug/review/uiux_planner-390-dark.jpg) [Light](../.debug/review/uiux_planner-390-light.jpg) [Workspace](../.debug/nested/uiux_planner.jpg) |
| `projects` · ProjectsScreen | Default list and update date with saved grid preference retained | Selection, archive, duplicate and deletion flows retained. | [Desktop](../.debug/review/projects-1440-dark.jpg) [Light](../.debug/review/projects-1440-light.jpg) [Phone](../.debug/review/projects-390-dark.jpg) [Light](../.debug/review/projects-390-light.jpg) |
| `profile` · ProfileScreen | Quieter identity cover and account surfaces | Existing editing, preview and communication controls. Cloud persistence unverified. | [Desktop](../.debug/review/profile-1440-dark.jpg) [Light](../.debug/review/profile-1440-light.jpg) [Phone](../.debug/review/profile-390-dark.jpg) [Light](../.debug/review/profile-390-light.jpg) |
| `settings` · SettingsScreen | Blue default and selectable blue alongside existing colors | Theme, scale, density, preferences and data tools retained. No live writes. | [Desktop](../.debug/review/settings-1440-dark.jpg) [Light](../.debug/review/settings-1440-light.jpg) [Phone](../.debug/review/settings-390-dark.jpg) [Light](../.debug/review/settings-390-light.jpg) |
| `models` · ModelsWorkspace | Separate free and API views, aligned model rows, allowance before choice, explicit key form | Sample free catalog, masked credential field, provider and offline fixtures. No paid calls. | [Desktop](../.debug/review/models-1440-dark.jpg) [Light](../.debug/review/models-1440-light.jpg) [Phone](../.debug/review/models-390-dark.jpg) [Light](../.debug/review/models-390-light.jpg) |
| `ai_tools` · ProjectTools | Shared guide header and more compact recommendation panels | Existing decisions, alternatives and change review. Full impact display unverified. | [Desktop](../.debug/review/ai_tools-1440-dark.jpg) [Light](../.debug/review/ai_tools-1440-light.jpg) [Phone](../.debug/review/ai_tools-390-dark.jpg) [Light](../.debug/review/ai_tools-390-light.jpg) |
| `ai_copilot` · AICopilotScreen | Composer focus, touch targets, safe spacing and shared typography | Existing chat, mode, model, copy and recovery paths. Device keyboard occlusion unverified. | [Desktop](../.debug/review/ai_copilot-1440-dark.jpg) [Light](../.debug/review/ai_copilot-1440-light.jpg) [Phone](../.debug/review/ai_copilot-390-dark.jpg) [Light](../.debug/review/ai_copilot-390-light.jpg) |
| `ai_lab` · AIInnovationLabScreen | Shared guide, nested heading and responsive draft workspace | Comparison and saved experiment actions retained. Long output combinations not exhaustively tested. | [Desktop](../.debug/review/ai_lab-1440-dark.jpg) [Light](../.debug/review/ai_lab-1440-light.jpg) [Phone](../.debug/review/ai_lab-390-dark.jpg) [Light](../.debug/review/ai_lab-390-light.jpg) [Workspace](../.debug/nested/ai_lab.jpg) |
| `prompt_generator` · PromptGeneratorScreen | Custom task context names the project and selected task | ClientJourney wraps editor, rewrite, save, copy and history. Custom editor remains under disclosure. | [Desktop](../.debug/review/prompt_generator-1440-dark.jpg) [Light](../.debug/review/prompt_generator-1440-light.jpg) [Phone](../.debug/review/prompt_generator-390-dark.jpg) [Light](../.debug/review/prompt_generator-390-light.jpg) |
| `build_guide` · BuildGuideScreen | Shared guide views, grouped instructions and compact embedded controls | Playbook, milestones, guided tasks and prompts retained. Manual completion still lives in Guided Build. | [Desktop](../.debug/review/build_guide-1440-dark.jpg) [Light](../.debug/review/build_guide-1440-light.jpg) [Phone](../.debug/review/build_guide-390-dark.jpg) [Light](../.debug/review/build_guide-390-light.jpg) |
| `roadmap` · RoadmapScreen | Current and pending phases expanded, completed phases collapsible | ClientJourney wraps engineering tasks. Dependency and save behavior retained. | [Desktop](../.debug/review/roadmap-1440-dark.jpg) [Light](../.debug/review/roadmap-1440-light.jpg) [Phone](../.debug/review/roadmap-390-dark.jpg) [Light](../.debug/review/roadmap-390-light.jpg) |
| `security` · SecurityScreen | Documentation coverage distinguished from implementation evidence | Controls workspace and safe examples retained. No severity inferred for guidelines lacking severity data. | [Desktop](../.debug/review/security-1440-dark.jpg) [Light](../.debug/review/security-1440-light.jpg) [Phone](../.debug/review/security-390-dark.jpg) [Light](../.debug/review/security-390-light.jpg) [Workspace](../.debug/nested/security.jpg) |
| `testing` · TestingScreen | Separate proposed cases and recorded results with text statuses | QA queue, test detail, links and persistence retained. | [Desktop](../.debug/review/testing-1440-dark.jpg) [Light](../.debug/review/testing-1440-light.jpg) [Phone](../.debug/review/testing-390-dark.jpg) [Light](../.debug/review/testing-390-light.jpg) [Workspace](../.debug/nested/testing.jpg) |
| `maintenance` · MaintenanceScreen | Recurring checks distinguished from open issues | Review log and resolution actions retained. No automatic urgency classification. | [Desktop](../.debug/review/maintenance-1440-dark.jpg) [Light](../.debug/review/maintenance-1440-light.jpg) [Phone](../.debug/review/maintenance-390-dark.jpg) [Light](../.debug/review/maintenance-390-light.jpg) |
| `deployment` · DeploymentScreen | Preparation and publishing distinguished explicitly | Launch gates, item links and release workspace retained. No deployment performed. | [Desktop](../.debug/review/deployment-1440-dark.jpg) [Light](../.debug/review/deployment-1440-light.jpg) [Phone](../.debug/review/deployment-390-dark.jpg) [Light](../.debug/review/deployment-390-light.jpg) [Workspace](../.debug/nested/deployment.jpg) |
| `repository_health` · RepositoryHealthScreen | Last scan scope and never-scanned state near the title | Static findings, evidence and filters retained. No remote repository scanned. | [Desktop](../.debug/review/repository_health-1440-dark.jpg) [Light](../.debug/review/repository_health-1440-light.jpg) [Phone](../.debug/review/repository_health-390-dark.jpg) [Light](../.debug/review/repository_health-390-light.jpg) |
| `project_doctor` · ProjectDoctorScreen | Lowest coverage or missing evidence promoted with corrective link | Evidence and area filtering retained. Coverage is not a measure of severity. | [Desktop](../.debug/review/project_doctor-1440-dark.jpg) [Light](../.debug/review/project_doctor-1440-light.jpg) [Phone](../.debug/review/project_doctor-390-dark.jpg) [Light](../.debug/review/project_doctor-390-light.jpg) |
| `error_center` · ErrorCenterScreen | Narrower issue column and flexible detail | Manual entry, history and recovery retained. Large histories need further review. | [Desktop](../.debug/review/error_center-1440-dark.jpg) [Light](../.debug/review/error_center-1440-light.jpg) [Phone](../.debug/review/error_center-390-dark.jpg) [Light](../.debug/review/error_center-390-light.jpg) |
| `feature_builder` · FeatureBuilderScreen | Shared guide, task views, feature summary and tool labels revised | Request, review and approval flow retained. Not every feature kind visually inspected. | [Desktop](../.debug/review/feature_builder-1440-dark.jpg) [Light](../.debug/review/feature_builder-1440-light.jpg) [Phone](../.debug/review/feature_builder-390-dark.jpg) [Light](../.debug/review/feature_builder-390-light.jpg) |
| `vibe_workspace` · VibeWorkspaceScreen | Small screens start in the editor. Filename and storage scope beside edit area | Existing split, preview, file controls, undo and exports. No new file rail. | [Desktop](../.debug/review/vibe_workspace-1440-dark.jpg) [Light](../.debug/review/vibe_workspace-1440-light.jpg) [Phone](../.debug/review/vibe_workspace-390-dark.jpg) [Light](../.debug/review/vibe_workspace-390-light.jpg) |
| `notifications` · NotificationsScreen | Larger metadata, visible unread treatment, full timestamps and compact empty state | Inbox filters and read actions retained. Removed targets and real notification delivery unverified. | [Desktop](../.debug/review/notifications-1440-dark.jpg) [Light](../.debug/review/notifications-1440-light.jpg) [Phone](../.debug/review/notifications-390-dark.jpg) [Light](../.debug/review/notifications-390-light.jpg) |
| `whats_new` · WhatsNewScreen | Flatter dated timeline and simplified empty state | Categories, details, read state and links retained. Fixture contains no published entries. | [Desktop](../.debug/review/whats_new-1440-dark.jpg) [Light](../.debug/review/whats_new-1440-light.jpg) [Phone](../.debug/review/whats_new-390-dark.jpg) [Light](../.debug/review/whats_new-390-light.jpg) |

## Cleanup ledger

- Removed `src/components/ui/AICore.tsx` and the matching core, ring, orbit, responsive and animation rules in `src/index.css`. No route, import, worker, test or dynamically constructed reference was found. The separate brand logo and its animation remain.
- Removed `public/engineer/desk.webp`, `desk-tablet.webp` and `desk-portrait.webp` after checking tracked code, templates, metadata, CSS, tests and asset references. The landing and sign-in views use the horizon images. Intake still uses stack.svg.
- Removed the superseded guide icon map and tile CSS, duplicate story columns, route metrics, third pane, gradient and hover treatments, repeated theme overrides and the guide step truncation. Guide data is grouped by task ID and the UI retains each child instruction.
- Removed unused imports and local bindings across scripts, browser components, server, Firebase services and planning code. The table below lists TypeScript findings removed from the working tree. A second run found no unused locals. Function parameters required by callback positions remain.
- No package changes. The TypeScript compiler alias is used by practice smoke tests, Transformers loads from the device worker and type packages are consumed through TypeScript resolution. No other direct package was confirmed obsolete. No lockfile update or dependency refresh was needed.
- Kept runtime selectors, lazy entry points, fixtures, legacy adapters, deployment scripts and public metadata with known or possible runtime consumers. The cleanup does not certify the absence of every unused export or selector.

### Local symbols removed

| Path | Symbols |
| --- | --- |
| `scripts/discoverySmoke.ts` | `DiscoveryDraft` |
| `scripts/featureWorkspaceSmoke.ts` | `featureKind` |
| `scripts/practiceIntegrationsSmoke.ts` | `CompetitiveSubmission` |
| `scripts/productPlanSmoke.ts` | `nextQuestion`, `discoveryProgress` |
| `server/codeExecutionHandler.ts` | `ExecutionResult` |
| `server/native/judge0.ts` | `JudgeCase` |
| `server/workspaceRuns.ts` | `RunCheck` |
| `src/components/ai/ExperimentResultActions.tsx` | `React` |
| `src/components/ai/ExperimentWorkspace.tsx` | `React` |
| `src/components/designs/DesignLibrary.tsx` | `React`, `user` |
| `src/components/designs/DesignPreview.tsx` | `React` |
| `src/components/designs/DomainSchematic.tsx` | `React` |
| `src/components/discovery/DiscoveryPanels.tsx` | `discoveryArchitecture` |
| `src/components/discovery/discoveryArchitecture.ts` | `DbField` |
| `src/components/features/FeaturePlanViews.tsx` | `React` |
| `src/components/features/FeatureToolkit.tsx` | `React` |
| `src/components/learning/ContextualTutor.tsx` | `React` |
| `src/components/playbook/DesignDirection.tsx` | `React` |
| `src/components/playbook/GuidePromptCard.tsx` | `React` |
| `src/components/playbook/ImplementationGuide.tsx` | `CircleHelp`, `FileCode2`, `FlaskConical`, `LayoutDashboard`, `ListChecks`, `Network`, `SquareTerminal`, `Wrench` |
| `src/components/playbook/ProjectTools.tsx` | `React` |
| `src/components/playbook/SupportingTools.tsx` | `React` |
| `src/components/playbook/ToolRecommendations.tsx` | `React` |
| `src/components/screens/AIInnovationLabScreen.tsx` | `Copy` |
| `src/components/screens/ArchitectureSpecScreen.tsx` | `ShieldCheck` |
| `src/components/screens/AuthPlannerScreen.tsx` | `LogOut` |
| `src/components/screens/DatabasePlannerScreen.tsx` | `KeyRound` |
| `src/components/screens/DeploymentScreen.tsx` | `ListChecks` |
| `src/components/screens/ModelsWorkspace.tsx` | `Check` |
| `src/components/screens/RoadmapScreen.tsx` | `Clock`, `RoadmapPhase` |
| `src/components/screens/SecurityScreen.tsx` | `LockKeyhole` |
| `src/components/screens/TestingScreen.tsx` | `TestTube2`, `ShieldCheck`, `Smartphone`, `Network` |
| `src/data/academy/extendedCourses.ts` | `TS` |
| `src/data/academy/generatedPractice.ts` | `normalize`, `f` |
| `src/data/academy/native/practice.ts` | `PracticeLanguage` |
| `src/firebase/designService.ts` | `emptyDesignWorkspace` |
| `src/firebase/firestoreService.ts` | `Timestamp` |
| `src/project/productPlan.ts` | `RoadmapTask` |
| `src/utils/blueprintGenerator.ts` | `isFullstack` |
| `src/utils/buildGuidance.ts` | `clean` |

## Production asset sizes

Combined uncompressed bytes in `dist/assets` from the same production build command. This includes lazy chunks. It is not a measurement of first-load transfer.

| Asset | Before | After | Change |
| --- | ---: | ---: | ---: |
| JS | 2,690,182 | 2,694,832 | +4,650 |
| CSS | 212,308 | 205,689 | -6,619 |
