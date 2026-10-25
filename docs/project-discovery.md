# Project discovery and build playbook

`create_project` remains the single New Project route. Landing → Start Building opens public discovery. Authentication is deferred until the user confirms creation. Existing projects, routes, Auth, Firestore rules and Firebase AI Logic remain supported.

## Requirements flow

- `discoveryEngine.ts`, `discoveryFacts.ts` and `discoveryInterview.ts` ask one relevant question at a time. The guided local engine extracts concrete statements and explicit exclusions, clarifies broad audiences, and follows the problem, roles, permissions, user journey, essential/future scope, AI context, data, constraints, design and success criteria. It is labeled guided discovery, not simulated live AI.
- `CreateProjectScreen.tsx` owns draft/edit/restart/recovery state. “I'm not sure” opens an explicit recommendation with Use, Alternatives and a custom-answer path. Critical unknowns do not count as resolved. Saved skill avoids asking the same experience question again.
- `discoveryStorage.ts` validates account-scoped local drafts and tab-scoped guest drafts. Stable project IDs and sign-in handoff preserve answers without creating partial cloud projects.
- `src/types/projectRequirements.ts` defines the shared requirements, role/journey/feature contracts, tool choices, dashboard configuration and build tasks.
- `src/project/requirements.ts` adapts discovery or a saved blueprint to those types. Viewing an old project derives a plan without writing a migration.
- `productPlan.ts` derives pages, features, contracts, domain dashboards, tasks, roadmap, prompts, environment scopes, security and deployment. The established delivery, study, interview and feedback schemas remain reusable contracts; other domains receive their own records and workflows.
- `toolCatalog.ts` ranks a vendor-neutral catalogue using requirements, skill, cost profile, constraints and integration dependencies. Only relevant categories appear. Four category recommendations are initially visible, with more available on request. Each has two or three alternatives, fit reasoning, cost/difficulty metadata, tradeoffs, comparison and explicit selection.

Review distinguishes answers, extracted facts and accepted recommendations. Individual answers and tools are editable before **Looks Good — Build My Project**. The request to Firebase AI Logic includes the approved requirements, selected tools and contracts. Model failure uses a clearly labeled deterministic blueprint. The final adapter preserves the approved requirements even when model output disagrees.

## Workspace experience

`src/components/playbook/` contains shared tool recommendations, the domain dashboard, progressive design direction and the Project Build Playbook. Existing specialist screens continue using the compatible Blueprint fields.

The playbook has 18 navigable sections, with expandable page/feature/API contracts and a Quick View / Explain / Deep Dive design system. Guided Build Mode exposes one task, suggested files, implementation steps, an example, coding prompt, checks, troubleshooting and done criteria. There is a separate implementation task for every approved essential feature.

Education uses learning paths and practice/progress planning; commerce uses order transitions and catalog contracts; management uses task boards and workspace responsibilities; portfolios use content/conversion and launch checklists; research uses sources and evidence workflows. Role-specific panels reflect privileges. Operational panels explicitly state they have no connected live data; recorded build completion is the only progress represented. The original developer activity dashboard stays available.

“I’m stuck” passes the active task, approved requirements, selected tools, skill and recorded completion to the existing project-scoped Mentor input. It does not automatically send a message.

## Persistence and compatibility

`Blueprint.productPlan` is optional and versioned. Both existing atomic Firestore create/update paths persist it with the authenticated owner. `normalizeProject` validates optional plans; malformed plans fall back to the saved blueprint. Old projects remain readable without rewriting their data.

Tool changes regenerate the existing architecture/frontend/backend/database/auth/security/testing/deployment/roadmap/prompt fields together. Old custom roadmap work is preserved for review. Changed infrastructure invalidates stale generated-task completion claims. Marking a build task updates the same saved plan and roadmap entry; failed cloud writes leave the previous state active. The current guide step is stored per owner/project on the browser.

Public discovery never writes a cloud project. Generation still uses a single stable ID and the existing atomic project/blueprint save, including retry after ambiguous network failure. Browser storage failures show a session-only notice. Image references remain in memory and must be reattached after refresh.

## Verification

Required: `npm run lint`, `npm run test`, `npm run build:client`.

The test suite includes `discoverySmoke.ts` and `productPlanSmoke.ts`: adaptive scope, rich briefs/exclusions, edits, saved skill, critical completeness, seven product profiles, five dashboard structures, relevant market choices, tool propagation, personalized prompts, legacy/malformed normalization, task completion and Firestore document budgets.

`npm run test:browser` runs the existing isolated Chromium audit plus discovery/playbook interactions. `AUDIT_PRODUCT_ONLY=1 npm run test:browser` targets the playbook, then runs public landing/sign-in/storage checks. Coverage includes 18 sections, page actions/acceptance, progressive design disclosure, tool change/reload, save failure/retry, task/current-step refresh, Mentor context handoff, responsive tool comparisons and the full-viewport hero. Auth, Firestore and model services are controlled test doubles; these do not establish live Google OAuth, database-rule enforcement or real model quality.

Publishing follows `AGENTS.md`: verified commit → GitHub main → existing Actions workflow → permanent Firebase URL. No direct Firebase deployment or new deployment token is required.
