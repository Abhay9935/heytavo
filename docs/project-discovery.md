# Project discovery

The existing `create_project` screen is the only New Project route. It is public so the landing page's Start Building action opens discovery immediately. Account access and Firestore writes still require authentication. Signing in from discovery restores this tab's guest draft and review.

## Structure

- `src/components/screens/CreateProjectScreen.tsx`: conversation state, editing, image references, generation and save lifecycle.
- `src/components/discovery/discoveryEngine.ts`: typed draft, adaptive question plan, explicit-answer overrides, completion, recommendations and requirement brief.
- `discoveryFacts.ts`: extracts concrete requirements from earlier free-text answers, including explicit negatives. Resolved facts avoid redundant questions and remain editable in review.
- `discoveryArchitecture.ts`: the shared proposed fields, relationships, API contracts, testing, build sequence and tool decisions used by review and local generation.
- `DiscoveryPanels.tsx`: messages, suggested replies, stages, live understanding and review.
- `discoveryStorage.ts`: versioned, validated browser drafts. Signed-in drafts use an account-specific local-storage key; guest drafts use tab-scoped session storage. Restricted storage falls back to the existing in-memory wrapper and displays a session-only notice.
- `discoveryProject.ts`: maps discovery to the existing AI request and Project/Blueprint model. It uses the existing generator, transformer, specialization and build-guidance functions. Requirements, extracted facts, recommendations and the proposed architecture are retained in `blueprint.geminiData.discovery`; the current Firestore serializer and loader already support that field.

The question engine runs locally and is labeled as guided discovery. It does not simulate a live model conversation. It recomputes relevant questions after answers: a portfolio or static landing page normally has five prompts, study projects cover content and progress, delivery covers participants/fulfillment/maps/payment, interview projects cover practice/evaluation, and feedback SaaS covers organizations, saved feedback and possible subscriptions. Free-text answers are always supported. Explicit decisions take precedence over recommendations; optional skipped/uncertain areas are labeled for recommendation in review.

## Creation and recovery

No cloud project is written during discovery. Confirmation uses the existing Firebase AI Logic client and the existing atomic `createProjectWithBlueprint` save. The production flow does not require a local Express server. A stable draft/project ID prevents retries, refreshes and repeated clicks from producing multiple project records. A failed save keeps the draft and, while mounted, the prepared blueprint. Both API requests and cloud-save waiting are bounded; an ambiguous delayed save is retried using the same ID.

Network errors, upstream errors and invalid AI output use a deterministic local blueprint, explicitly labeled as local generation. Authentication/rate-limit errors remain actionable failures. Tool recommendations explain the requirement they serve and their tradeoffs. Review exposes individual decisions and proposed data fields. The Firebase AI Logic request carries the approved proposal, and eight prompt categories include the actual brief and proposed contracts. A public static project does not receive an unnecessary database or authentication phase.

Design, stack, deadline and detailed technical preferences remain available in the optional review panel. UI references are held in memory rather than browser draft storage; reattach after a refresh or leaving discovery.

## Verification

- `npm run lint`
- `npm test` (includes `test:discovery`)
- `npm run build`
- `npm run test:browser`

Discovery unit checks cover the five requested ideas plus interview preparation, branching/overrides, skip/edit, corrupt drafts, existing project normalization, personalized prompts and stable IDs. The browser audit uses isolated Firebase/auth/Firebase AI Logic test doubles and verifies nine widths, four laptop viewport heights, hero composition, sphere removal, full discovery/review, edit/skip/restart, refresh/back, cloud-write failure/retry, network fallback, guest sign-in handoff and existing project/workspace behavior.

These test doubles do not verify Google OAuth or a production Firestore project. In this environment those credentials are absent, and the local Firestore emulator download from `storage.googleapis.com` is blocked by network policy. Run `npm run test:firestore` against a local emulator and verify real sign-in/persistence after the required Firebase configuration is supplied. No Firestore rules were changed.
