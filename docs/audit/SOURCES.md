# Sources

Official guidance applicable to the audited changes is mapped below. Agent source checks were made over HTTPS where noted in the findings. No third-party benchmark was substituted for local measurements.

| Guideline | Application |
|---|---|
| [OpenAI Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) | Specialized, bounded work with coordinated file ownership and independent final review. |
| [Google Cloud Run container contract](https://cloud.google.com/run/docs/container-contract#port) | Standalone containers own the listener and use the assigned port on all interfaces. |
| [Firebase Hosting rewrites](https://firebase.google.com/docs/hosting/full-config#rewrites) | Explains why a catch-all returns HTML for requests to an unconnected workspace API. |
| [Firestore WriteBatch](https://firebase.google.com/docs/reference/js/firestore_.writebatch#writebatchupdatedocumentref_data) | An update of an absent document fails the batch. Used to prevent a stale edit from recreating a deleted project. |
| [Firebase rules conditions](https://firebase.google.com/docs/firestore/security/rules-conditions) · [emulator suite](https://firebase.google.com/docs/emulator-suite) | Server-side authorization and direct client rules are separate boundaries. Dummy-project emulator tests use the actual rules. |
| [Firebase Auth current user](https://firebase.google.com/docs/auth/web/manage-users#get_the_currently_signed-in_user) · [Admin Auth errors](https://firebase.google.com/docs/auth/admin/errors) | Treat the observer as the session source and distinguish invalid sessions from service outages. |
| [OWASP ASVS](https://owasp.org/projects/ASVS/) · [Authorization cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) | Review ownership, access defaults, verification errors, and server-side controls. No offensive testing. |
| [Express behind proxies](https://expressjs.com/en/guide/behind-proxies.html) | Deployment topology must define which forwarding information the server can trust. |
| [WAI modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Modal names, focus containment, Escape, keyboard bypass, and minimum interaction sizes. Animation-from-interactions is AAA guidance. |
| [MDN media query changes](https://developer.mozilla.org/en-US/docs/Web/API/MediaQueryList/change_event) | Honor OS preference changes without page reload. |
| [Playwright best practices](https://playwright.dev/docs/best-practices) | Test what users see with named roles and await observable state changes. |
| [Lighthouse overview](https://developer.chrome.com/docs/lighthouse/overview/) · [Core Web Vitals](https://web.dev/articles/vitals) · [LCP optimization](https://web.dev/articles/optimize-lcp) | Use reproducible lab profiles, distinguish field data, and prioritize the measured render bottleneck. |
| [Google noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing) · [Canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) | A public crawler must reach HTML to see noindex. Align canonical metadata and sitemap if the preferred search hostname changes. |
| [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Make build availability visible and provide one recovery action when automated execution is unavailable. |
| [Cloud Run concurrency](https://docs.cloud.google.com/run/docs/about-concurrency) · [Cloud Tasks queue controls](https://docs.cloud.google.com/tasks/docs/configuring-queues) | Base admission limits and backpressure on measured resource use. |
| [React useEffect](https://react.dev/reference/react/useEffect) | Cancel subscriptions and ignore late asynchronous results when a component changes identity. |
| [Vite performance](https://vite.dev/guide/performance) · [React lazy](https://react.dev/reference/react/lazy) | Analyze the eager module graph before deferring optional workspace UI on public routes. |
| [MDN AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal) | Combine caller cancellation with a read deadline. A client abort cannot guarantee cancellation of a billed operation. |
| [Firestore deletion](https://firebase.google.com/docs/firestore/manage-data/delete-data) | Deleting a parent does not cascade into subcollections. Define retention and cleanup separately. |
| [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit) | Verify compatible lockfile changes after a clean installation. Registry severity is a package signal. |
| [GitHub REST API best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api) | Limit parallel requests and handle secondary-rate-limit responses in Repository Health. |
| [Google SRE on scheduled jobs](https://sre.google/sre-book/distributed-periodic-scheduling/) | Recurring digests need durable ownership and explicit recovery for interrupted jobs. |
| [OWASP Top 10](https://owasp.org/www-project-top-ten/) · [WSTG](https://owasp.org/www-project-web-security-testing-guide/) | Organize the defensive review by authentication, access, data and failure handling. No claim of formal certification. |
| [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) | Compare content against the available width after scrollbars at phone sizes. |

## Retrieval and scope

The [source log](evidence/references.txt) records the 34 reference URLs and successful HTTP responses during the audit. A successful request alone does not establish agreement with a recommendation. The table identifies the applied principle. Project-specific evidence comes from the [screen registry](../../src/navigation/screenRegistry.ts), [API entry point](../../server/index.ts), [Hosting rules](../../firebase.json), [Firestore rules](../../firestore.rules), [deployment guide](../../DEPLOYMENT.md), local browser fixtures, package audit and emulator runs. The package [advisory list](evidence/dependencies.json) comes from the npm registry.

The commercial and onboarding ideas are experiments. No PageSpeed field report, competitor benchmark, customer study or pricing research was used. Apple and Material visual conventions were not scored as platform requirements for this web application.
