# Feature Implementation Workspace

The existing Feature Builder route now takes a natural-language feature request through relevant follow-up questions, an editable brief, a proposed implementation plan and explicit approval. Planning is deterministic and project-aware; it works without a model or network connection. It does not claim to have inspected or changed the user's source repository. Live Mentor assistance remains available through the existing Copilot handoff.

## Planning and tools

`src/features/planning` separates discovery, feature recipes, planning, schema drafts, tool-specific prompts and project integration. Resume analysis, chat, subscriptions, uploads, search, notifications, administration, recommendations, booking, authentication and appearance each have different contracts and tests. Other requests receive a conservative custom slice and an outcome question. This local engine is bounded; it cannot infer arbitrary domain requirements as a general-purpose model would. Users should review assumptions before approval.

The workspace exposes fourteen sections with progressive detail: the user journey, wireframe, frontend files, backend contracts, schema, authentication, AI/API boundaries, tools, build tasks, tests, security, troubleshooting and completion criteria. Suggested paths are labeled as proposed. Existing-file responsibilities must be located before implementation. Prior repository finding paths are labeled as observations, never a verified inventory.

Design, UI generation and coding helpers have independent recommendations and selections. Their copyable prompts describe the selected tool's workflow and the current project's stack, users, feature flow, files, contracts and checks. Changing a helper updates the instructions; it does not silently replace infrastructure. Global platform changes reapply approved feature contracts and reset affected feature progress for review.

## Approval, persistence and compatibility

Local discovery drafts and stage use the existing account/project-scoped safe browser storage. Explicit draft saves persist a compact feature record without changing architecture. Approval uses the existing authenticated project-update callback and adds pages, component responsibilities, APIs, entities, schema drafts, security, tests, a master prompt and granular roadmap tasks. Repeated approval of the same record is idempotent. Failed saves retain the previous project and local draft. No Firebase configuration, authentication contract, collection or rule is changed.

`blueprint.featureWorkspace` is optional, versioned and validated on load. Old projects and legacy accepted feature roadmap tasks continue to work. Up to twenty feature records are supported per project; size guards stop writes approaching the Firestore document limit. Records store the feature request, answers, selected helper IDs and approval status. Full build tasks are derived on read through `getProductPlan`; roadmap IDs hold user-recorded completion. Derived task prompts are excluded from persisted task arrays to avoid duplicating large text. Existing task prompt requirement JSON is compacted without removing requirements.

Schema and access-policy examples are reviewable drafts, not executed migrations or deployed rules. Trusted write paths must independently authenticate, authorize and validate data. Planning and approval describe software to build; neither claims that external services or feature source code already exist.

“Start Building This Feature” opens the exact next feature task in the existing Guided Build. “I'm Stuck” includes the project, feature, stack, files, current task, supplied implementation/error and recorded completed tasks. The handoff fits the live question-size limit and labels shortened context.

## Verification

- Required checks: `npm run lint`, `npm run test`, `npm run build:client`.
- `featureWorkspaceSmoke.ts` covers eleven feature profiles, adaptive questions, read-only planning, draft saves, approval/idempotency, architecture/roadmap integration, helper and provider switching, progress, malformed/legacy records, safe path evidence, prompt limits and document size budgets.
- `AUDIT_FEATURE_ONLY=1 npm run test:browser` covers discovery, all fourteen views, prompt switching/copying, failed approval/retry, refresh, progress/auto-advance, keyboard tabs, Copilot/Guided Build handoffs, ten feature types and widths 1920, 1440, 1366, 1280, 1024, 768, 430, 390 and 360.
- `AUDIT_PRODUCT_ONLY=1 npm run test:browser` checks the shared discovery, playbook and specialist implementation guides after the task hydration changes.
- Browser cloud/auth/model services use controlled fixtures. They verify application behavior, not a real signed-in production write or external provider response. Publish through the existing main-branch GitHub Actions workflow and permanent Firebase URL.
