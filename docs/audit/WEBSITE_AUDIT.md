# HeyTavo website audit

**Release recommendation · Hold automated builds until the production API is connected and verified.**

The audit identified **34 findings**. The isolated branch contains **29 fixes**, leaving **five open**. All 36 specialist roles were launched in batches and supplied findings or test evidence. The independent reviewer returned after an interrupted run. This report covers local verification and read-only checks of both published frontends. The changes have not been deployed.

| Priority | Reported | Fixed in branch | Open |
|---|---:|---:|---:|
| P0 Critical | 1 | 1 | 0 |
| P1 High | 6 | 4 | 2 |
| P2 Medium | 21 | 19 | 2 |
| P3 Low | 6 | 5 | 1 |
| **Total** | **34** | **29** | **5** |

One package remediation covers eight affected dependency entries. The register includes reproduced failures, issues established by code review and operational risks. It does not imply 34 customer incidents. Optional P4 ideas sit in the roadmap.

## Why the build screen failed

The browser tries to load model connections as JSON. On both [Tavoworkbench](https://tavoworkbench.web.app/?screen=landing) and the original Firebase host, the public path `/api/workspace/models` returned **HTTP 200 with HTML**. The [Hosting configuration](../../firebase.json) sends unmatched requests to the app shell. A URL containing `?screen=build_guide` opens the website. It does not identify a workspace API. [Read-only HTTP evidence](evidence/hosting.txt)

The branch improves backend startup, timeouts and runner checks. The guide can still provide a prompt and acceptance criteria to use in an editor. A production API with Firebase authorization and a protected execution worker must be provisioned or identified, connected to the frontend and verified with a disposable project before automated builds can be relied on. No production model request or repository write was made.

## Release risks

| Ticket | Severity | Remaining work |
|---|---|---|
| HT-26 | High | Route a real HTTPS workspace service, verify both frontend origins, OAuth, model access and the isolated check runner. |
| HT-27 | High | Design an explicit restart when a pinned branch has advanced. Preserve prior usage and require checks and approval again. |
| HT-28 | Medium | Approve retention and cleanup rules for late writes, dependent records and run history after project deletion. |
| HT-29 | Medium | Confirm the proxy topology, shared limits, worker capacity and per-account spend under staging load. |
| HT-32 | Low | Prevent overlapping digest jobs and resume large backlogs with durable job ownership. |

## Results and scores

The latest local test evidence includes a production build, type check, unit and regression suites, Firestore emulator, a gVisor repository exercise and browser workflows. The public tour was exercised in Chromium, Firefox and WebKit. The production dependency audit fell from eight affected entries to zero in the tested lockfile. Mobile landing transfer fell 64.0% and median LCP fell from 10.15 to 5.12 seconds. The 2.5-second goal remains unmet.

**Overall assessment · 70/100**. This is the rounded equal-weight mean of the eight scores below. For seven dimensions, four criteria each receive up to 25 points. A verified check earns 25, representative coverage 20, partial evidence 15, material limitations 10, minimal coverage 5 and a blocked outcome 0. Numbers in each row follow the listed criteria in order. Performance uses the matched median mobile Lighthouse score directly. These are audit judgments with test evidence. The scores do not estimate a probability of success.

| Dimension | /100 | Basis |
|---|---:|---|
| Design | 75 | Visual hierarchy, responsive layout, consistency, dense guide readability · 20 + 20 + 20 + 15 |
| Functionality | 65 | Route coverage, planning and persistence, fixture build flow, live automated build · 25 + 20 + 20 + 0 |
| Security | 80 | Package remediation, emulator ownership tests, authentication verification, production controls · 25 + 25 + 20 + 10 |
| Performance | 61 | Median of three mobile landing audits. Score range 54–71. |
| Accessibility | 70 | Automated landing tests, keyboard and dialogs, reflow and motion, assistive technology evidence · 25 + 20 + 20 + 5 |
| User experience | 70 | Sign-in continuity, failure recovery, mobile journeys, clarity about real build availability · 20 + 20 + 20 + 10 |
| Code quality | 80 | Type checking, regression suite, separation of responsibilities, job and state maintainability · 25 + 25 + 15 + 15 |
| Production readiness | 55 | Build output, local integration evidence, deployed API, operational validation · 25 + 20 + 0 + 10 |

## System and coverage

HeyTavo helps developers turn an idea into a blueprint, tasks, implementation guidance and reviewable changes. React 19, TypeScript and Vite provide a query-routed single-page application. Firebase Auth identifies the account and Firestore stores owned project metadata and blueprint data. Browser storage supports guest work and scoped recovery. The Express service handles API requests. The optional build path depends on a configured provider, a GitHub branch, a pinned snapshot, an isolated execution environment and explicit approval.

| Area | Canonical screens covered by the browser matrix |
|---|---|
| Public | Landing, Login, New Project |
| Account and workspaces | Dashboard, Workspaces, Project Overview, Profile, Settings, Models, Notifications, What's New |
| Planning | Blueprints, Specification, Required Pages, Frontend, Backend & APIs, Database, Authentication, UI/UX, Project Tools |
| Implementation | HeyTavo, AI Experiments, Prompt Studio, Implementation Guide, Roadmap, Feature Builder, Local Draft Files |
| Verification and release | Security, Testing, Deploy, Repository Health, Project Doctor, Error Center |

The [registry](../../src/navigation/screenRegistry.ts) contains all 33 components and seven legacy aliases. The [API map](../../server/index.ts) covers workspace models, GitHub, runs and Mentor, integrations, code execution, blueprint generation, assistant, repository review, notifications and internal jobs. Local tests used controlled providers. A route rendering successfully does not establish coverage of all its controls.

## What each specialist found

| Role | Finding or verification |
|---|---|
| A01 · Architecture | Mapped the SPA, service entry point and missing production API connection. |
| A02 · Frontend | Reproduced wrong project selection after sign-in, missing export semantics and a stale system theme. |
| A03 · Backend | Identified listener suppression, late runner checks and notification races. |
| A04 · TypeScript | Found unbounded reads, overlapping polling and no clean path for a moved branch. |
| A05 · API | Identified blank Mentor successes and scans reporting completion after a failed read. |
| A06 · Database | Found stale parent recreation, unnecessary legacy reads, bulk limits and digest mismatch. |
| A07 · Functional QA | Confirmed keyboard failure in Export and disappearing notification errors. |
| A08 · End-to-end | Exercised Studio North from project evidence to an approved fixture change. |
| A09 · Unit tests | Verified a hung workspace read and identified missing timeout assertions. |
| A10 · Regression | Confirmed the local gVisor fixture detects a failing unpublished page check and accepts the repair. |
| A11 · Edge cases | Found that late saved scans could replace current form input. |
| A12 · Cross-browser | Established the seven-width public matrix. The lead completed WebKit after supplying missing libraries. |
| A13 · UI | Reviewed phone and desktop hierarchy and the gap between the tour and actual build availability. |
| A14 · UX | Identified draft collisions and disappearing guest references during authentication. |
| A15 · Responsive | Checked 21 route and width combinations across landing, sign-in and intake. |
| A16 · Motion | Reproduced pointer motion with reduced motion enabled and added a regression check. |
| A17 · Accessibility | Confirmed no keyboard bypass from the sign-in header. |
| A18 · Design system | Reproduced search opening over another dialog and leaving scroll locked. |
| A19 · Defensive security | Reviewed owner checks, protected data, logs and ingress assumptions. |
| A20 · Authentication | Found duplicate profile synchronization, hidden sign-out failures and ambiguous verifier errors. |
| A21 · Authorization | Reviewed model and Mentor ownership checks and identified missing direct rules evidence. |
| A22 · Privacy | Found mismatch in export wording, optional analytics behavior and unresolved retention policy. |
| A23 · Dependencies | Identified eight affected production package entries and verified compatible remediation. |
| A24 · Infrastructure | Verified standalone startup with a Cloud Run service variable and local emulator behavior. |
| A25 · Performance | Measured the original high LCP and substantial unused startup JavaScript. |
| A26 · Memory and rendering | Recorded redundant pointer-driven layout reads on four offscreen cards. |
| A27 · SEO | Found preview crawl rules preventing discovery of noindex and confirmed the legacy canonical host. |
| A28 · Network | Found bursty browser scans and wide deletion-related reads. |
| A29 · Assets | Demonstrated portrait artwork reuse while keeping the desktop image. |
| A30 · Scalability | Distinguished task-local budgets from shared capacity and highlighted digest backlog limits. |
| A31 · First-time visitor | Found two sets of early choices competing for attention on mobile. |
| A32 · Returning customer | Reproduced Back restoring Beta on an earlier Alpha overview. |
| A33 · Impatient customer | Reproduced a failed standalone Mentor turn losing its draft and attachment. |
| A34 · Product | Prioritized honest execution availability and a clear first verified result. |
| A35 · Founder | Proposed measuring handoffs and return usage before investing in paid plans. |
| A36 · Independent reviewer | Caught a second draft overwrite on resume, retry-budget consumption, an analytics leak into recommendations and failed-chunk recovery. Follow-up changes and tests address these paths. |

## Full audit packet

- [Bug register with locations, evidence and reproduction](BUG_REPORT.md)
- [Changed files and rationale](FIXES_APPLIED.md)
- [Interface review and paired screenshots](UI_UX_REVIEW.md)
- [Security and privacy](SECURITY_REPORT.md)
- [Performance measurements](PERFORMANCE_REPORT.md)
- [Tests, coverage and exclusions](TEST_RESULTS.md)
- [Ten ranked improvements and estimated complexity](PRODUCT_IMPROVEMENT_ROADMAP.md)
- [Sources and applicable guidance](SOURCES.md)

Worktree `audit/heytavo-website` · baseline `c0fc9e597764ef350afd7da9b1b3f0b18340bf7c`. No merge, publication or production deployment was performed in this audit.
