# Project implementation guide

The existing project routes now share a read-only implementation guide. UI/UX, Frontend, Backend, Database, Authentication, AI Lab, Security, Testing and Deployment expose the same eight views: Overview, Build Steps, Tools, Architecture, Files, AI Prompt, Testing and Troubleshooting. The existing Build Playbook also uses this component for those sections and APIs & Integrations. No new route, project collection or AI provider is introduced.

## Requirement source and compatibility

`getProductPlan(project)` remains the shared source for approved requirements, decisions, pages and build tasks. `implementationGuide` derives area-specific content from that plan and the current blueprint's schemas, API contracts and design tokens. Section reads are deterministic and do not call AI or write to Firestore. The guide works when live AI is unavailable and labels suggested contracts/paths as proposed work.

Saved plans receive the newly relevant UI-prototyping decision and design task in memory without replacing existing choices. Legacy projects without a product plan are adapted from their saved routes and recognized stack selections; opening a guide does not rewrite the project. Explicit tool or progress saves use the existing authenticated `onUpdateProject` boundary, which persists before replacing local state. Save failures leave the previous plan active.

Tool changes use `applyProductPlan` to update the same blueprint shape: decisions, data/auth/backend contracts, security, roadmap, prompts and deployment. Infrastructure changes reset completion for review. Generated file suggestions follow the chosen stack (for example Astro pages, Next.js route segments, FastAPI Python handlers, Firestore rules/indexes or SQL migrations). An explicit selection takes precedence over earlier vendor hints in the original idea.

## Progressive detail

The default view shows purpose, project rationale, chosen approach, AI helper, the next task and recorded progress. Deeper material is behind tabs and collapsed details. Tabs support arrows, Home/End, visible focus and ARIA selection/panel relationships. Flows are semantic ordered lists that wrap into cards. Prompts and file paths wrap on narrow screens; tool comparisons retain their existing contained table scrolling. Reduced-motion preferences are respected.

The UI/UX guide includes eight design workflow steps, a brief for every planned page, per-page prompts and collapsed design-system topics. Market tools are recommended by requirements, skill, constraints and budget. Framer fits content-led sites; Figma supports application design systems; UI exploration can use v0, Bolt, Lovable, Uizard, Relume or ProtoPie as appropriate. Coding and model providers remain separate responsibilities. No unmeasured claims about current model performance or pricing are implied; users should confirm provider plans and evaluate their own representative inputs.

## Existing workspaces and progress

Operational tools are mounted only when their workspace tab is opened: the design library and visual system, component/route explorer, API/service explorer, schema explorer, auth access matrix, AI experiments, security controls, QA execution and release checklist. Their existing persistence and actions remain intact. Existing design-detail, lesson, challenge and filter URLs open the design workspace directly, including after refresh. Section links open the matching playbook area; the APIs handoff uses the existing build-guide route.

“Start task in Guided Build” selects the exact task using the existing account/project-scoped task key and opens the existing build mode. UI design has a dedicated task with its eight-step workflow. Completion remains user-recorded and subject to acceptance checks; it is not a claim of independently verified production readiness. Legacy tasks added by this upgrade join the roadmap on explicit progress save.

## Verification

- `npm run lint`, `npm run test`, `npm run build:client` are required before publishing.
- `implementationGuideSmoke.ts` covers seven product profiles across ten areas, scoped exclusions, actual page briefs, unique project prompts, stack-specific paths, tool propagation, design progress, legacy read-only adaptation and Firestore document budgets.
- `AUDIT_PRODUCT_ONLY=1 npm run test:browser` exercises the existing discovery/playbook flows and the new specialist guides, all eight views, nine responsive widths, keyboard navigation, copied prompts, tool-save failure/retry/reload, database propagation, design-tool handoff, Guided Build progress and operational workspaces.
- Browser tests use isolated Firebase/Auth/AI fixtures. They establish app behavior, not a real signed-in cloud write or provider response. Production publishing uses the existing main-branch GitHub Actions workflow and permanent Firebase URL; no direct Firebase deploy is used.
