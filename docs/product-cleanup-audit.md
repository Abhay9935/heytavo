# DevMentor AI product cleanup

## Feature decisions

| Decision | Surface | Outcome |
| --- | --- | --- |
| Keep | Project discovery and AI blueprint generation | New Project opens discovery, requirements review, and blueprint generation. Architecture, specification, pages, frontend, API, database, authentication, and UI/UX remain available under Blueprints. |
| Improve | Dashboard | The account dashboard shows active projects, recent workspaces, roadmap progress, next actions, and recorded development activity. It also handles accounts with no projects. |
| Improve | Workspaces | The project library opens a dedicated project overview. The implementation guide, feature planning, local draft files, project diagnostics, and error history are accessible from Workspaces. Guided setup is shown in the project overview. |
| Merge | AI workflow | AI Mentor is the primary chat surface. Prompt Studio and AI Experiments are grouped below it, and the floating duplicate chat was removed. Saved experiment and prompt workflows remain usable. |
| Merge | Tool recommendations | The catalog and generic AI stack recommender were removed. Project Tools opens the existing blueprint-scoped recommendations and preserves saved stack selections. |
| Keep | Roadmap and production readiness | Roadmap retains implementation progress and access to testing. Deploy groups release planning, security, and Repository Health. |
| Improve | Sign-in layout | A compact breadcrumb row sits 24px above the sign-in cards. The cards share a row at tablet and desktop sizes and stack with a 20px gap on mobile at the default font size. |
| Keep | Shared services | Account profile and settings, notifications, product updates, project export, Google Sign-In, Firestore, and server-side AI integrations remain in use. |
| Remove | Standalone Learn, Practice, Skill Galaxy, Achievements, and learning analytics | The screens, search results, profile widgets, and obsolete settings were removed. Existing links resolve to the Implementation Guide, Workspaces, or Dashboard. Project design references and the contextual tutor remain available in UI/UX. |
| Remove | Redundant navigation and landing content | The workspace uses one responsive navigation surface. The landing page retains discovery, AI Mentor, and production actions while removing static product mockups, growth content, and duplicate footer navigation. |

The removed practice UI depended on shared catalogs, execution handlers, Firestore collections, and integration code. Those server paths, data contracts, and backend tests remain available. Existing notification records remain readable. Their links to retired screens no longer appear as actionable destinations. Local Draft Files keeps its existing browser-local storage and is labeled accordingly.

## Implementation areas

- Application shell, routing, search and navigation in `src/App.tsx`, `src/navigation/`, `src/components/Header.tsx`, `src/components/Sidebar.tsx`, and `src/components/navigation/`.
- Dashboard, workspace overview, project library, implementation guide, AI Mentor, sign-in, profile and settings in `src/components/screens/` and `src/components/playbook/ProductDashboard.tsx`.
- Landing content and styling in `src/components/landing/` and `src/styles/landing.css`. Shared design-reference styles remain in `src/styles/learning-studio.css`.
- Route compatibility, notification link validation, contextual setup, and project recommendations in `src/navigation/screenRegistry.ts`, `src/firebase/notificationService.ts`, `src/components/onboarding/`, and `src/utils/projectIntelligence.ts`.
- Verification in `scripts/browserAudit.ts`, `scripts/discoveryBrowser.ts`, `scripts/implementationGuideBrowser.ts`, and `scripts/productPlaybookBrowser.ts`. Browser checks for the retired screens were removed. Backend capability tests remain in the standard suite.
- The unused Motion and Autoprefixer dependencies were removed from the npm manifest and lockfile. Unreferenced frontend assets, practice UI, and obsolete styles were removed.

## Verification

- Node 24 clean install, TypeScript check, standard regression suite, and client and server builds passed.
- Chromium measured a 24px sign-in gap across six viewport sizes from 320px to 1440px. The tested desktop and tablet layouts fit without scrolling. The built Express app also served the sign-in page and returned the expected assistant API method response.
- The full Chromium audit passed across 32 routes, three project-data modes, and eight viewport widths. Controlled fixtures verified protected sign-in redirects, guest discovery, blueprint saves, workspace selection across reloads, and specialist implementation guides. A focused check also verified AI Mentor conversation reload.
- The cloud network blocked the official Firestore emulator download from `storage.googleapis.com`. Live Google Sign-In, Firestore, and Gemini still require verification with a configured Firebase project.

<details>
<summary>Changed files</summary>

| File | Change |
| --- | --- |
| `README.md` | Modified |
| `docs/learning-design-upgrade.md` | Modified |
| `docs/practice-integrations.md` | Modified |
| `docs/practice-layout-app-check.md` | Modified |
| `package-lock.json` | Modified |
| `package.json` | Modified |
| `scripts/browserAudit.ts` | Modified |
| `scripts/cDropdownBrowser.ts` | Removed |
| `scripts/discoveryBrowser.ts` | Modified |
| `scripts/implementationGuideBrowser.ts` | Modified |
| `scripts/learningStudioBrowser.ts` | Removed |
| `scripts/practiceLayoutBrowser.ts` | Removed |
| `scripts/productPlaybookBrowser.ts` | Modified |
| `scripts/smartPracticeBrowser.ts` | Removed |
| `src/App.tsx` | Modified |
| `src/assets/brand/devmentor-logo-flat.svg` | Removed |
| `src/assets/brand/devmentor-logo-full.svg` | Removed |
| `src/assets/brand/devmentor-logo-icon.svg` | Removed |
| `src/components/Header.tsx` | Modified |
| `src/components/Sidebar.tsx` | Modified |
| `src/components/copilot/CopilotDock.tsx` | Removed |
| `src/components/landing/ArchitecturePreview.tsx` | Removed |
| `src/components/landing/DevMentorCore3D.tsx` | Modified |
| `src/components/landing/DeveloperPipeline.tsx` | Modified |
| `src/components/landing/DeveloperUniverse.tsx` | Removed |
| `src/components/landing/FinalCTA.tsx` | Modified |
| `src/components/landing/HeroSection.tsx` | Modified |
| `src/components/landing/LandingNav.tsx` | Modified |
| `src/components/landing/MentorGrowthRepo.tsx` | Removed |
| `src/components/landing/ProblemSection.tsx` | Removed |
| `src/components/landing/ProductShowcase.tsx` | Removed |
| `src/components/landing/SystemTerminal.tsx` | Removed |
| `src/components/learning/CoursePracticeStats.tsx` | Removed |
| `src/components/learning/LearningContinuation.tsx` | Removed |
| `src/components/learning/LessonConnections.tsx` | Removed |
| `src/components/navigation/NavigationChrome.tsx` | Modified |
| `src/components/onboarding/ProjectOnboardingGuide.tsx` | Modified |
| `src/components/playbook/ProductDashboard.tsx` | Modified |
| `src/components/practice/CEditorHelp.tsx` | Removed |
| `src/components/practice/CodeEditor.tsx` | Removed |
| `src/components/practice/CodeforcesPublish.tsx` | Removed |
| `src/components/practice/GitHubPublish.tsx` | Removed |
| `src/components/practice/LessonPlayground.tsx` | Removed |
| `src/components/practice/PracticeCodingWorkspace.tsx` | Removed |
| `src/components/practice/ProblemsPanel.tsx` | Removed |
| `src/components/screens/AICopilotScreen.tsx` | Modified |
| `src/components/screens/AIToolsAdvisorScreen.tsx` | Removed |
| `src/components/screens/AcademyScreen.tsx` | Removed |
| `src/components/screens/AchievementsScreen.tsx` | Removed |
| `src/components/screens/AnalyticsScreen.tsx` | Removed |
| `src/components/screens/BuildGuideScreen.tsx` | Modified |
| `src/components/screens/DashboardScreen.tsx` | Modified |
| `src/components/screens/FeatureBuilderScreen.tsx` | Modified |
| `src/components/screens/LandingScreen.tsx` | Modified |
| `src/components/screens/LoginScreen.tsx` | Modified |
| `src/components/screens/NotificationsScreen.tsx` | Modified |
| `src/components/screens/PracticeScreen.tsx` | Removed |
| `src/components/screens/ProfileScreen.tsx` | Modified |
| `src/components/screens/ProjectsScreen.tsx` | Modified |
| `src/components/screens/SettingsScreen.tsx` | Modified |
| `src/components/screens/SkillGalaxyScreen.tsx` | Removed |
| `src/components/screens/UIUXPlannerScreen.tsx` | Modified |
| `src/components/screens/VibeWorkspaceScreen.tsx` | Modified |
| `src/firebase/notificationService.ts` | Modified |
| `src/hooks/useDeveloperActivity.ts` | Removed |
| `src/navigation/screenRegistry.ts` | Modified |
| `src/navigation/useScreenNavigation.ts` | Modified |
| `src/services/syntaxDiagnostics.ts` | Removed |
| `src/styles/landing.css` | Modified |
| `src/styles/learning-studio.css` | Modified |
| `src/styles/practice-workspace.css` | Removed |
| `src/styles/sidebar.css` | Removed |
| `src/types/blueprint.ts` | Modified |
| `src/utils/browserJudge.ts` | Removed |
| `src/utils/developerInsights.ts` | Removed |
| `src/utils/learningHandoff.ts` | Removed |
| `src/utils/projectIntelligence.ts` | Modified |
| `src/workers/syntaxDiagnostics.worker.ts` | Removed |
| `docs/product-cleanup-audit.md` | Added |
| `src/components/landing/MentorProduction.tsx` | Added |
| `src/navigation/workspaceNavigation.ts` | Added |

</details>
