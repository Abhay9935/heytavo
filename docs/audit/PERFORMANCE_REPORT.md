# Mobile performance and scalability

**Landing now transfers 1,115,370 fewer bytes per cold audit, a 64.0% reduction.** Median largest contentful paint (LCP) improved by 5.03 seconds. It remains above the 2.5-second target. The first visit to a workspace still loads account and project logic.

## Measurement

Three alternating pairs compared the saved baseline production bundle at `c0fc9e5` with the audit bundle on `/?screen=landing`. Lighthouse 13.8.0 used headless Chromium 156 with the simulated mobile profile, local static HTTP servers and no transfer compression. Each cell shows the median for its metric. Results include test-machine contention from overlapping checks. [Run values and baseline](evidence/lighthouse-summary.json) are available for inspection.

| Metric | Before | Audit branch | Goal | Assessment |
|---|---:|---:|---:|---|
| Lighthouse Performance | 43 | 61 | ≥90 | Missed |
| Accessibility | 100 | 100 | ≥95 | Met on landing |
| Best Practices | 96 | 96 | ≥95 | Met on landing |
| SEO | 100 | 100 | ≥95 | Met on landing |
| Largest contentful paint | 10.15 s | 5.12 s | ≤2.5 s | Missed |
| First contentful paint | 1.21 s | 1.21 s | — | Stable |
| Total blocking time | 3,119 ms | 851 ms | — | Sensitive to load |
| Cumulative layout shift | 0 | 0 | ≤0.10 | Met in lab |
| Transferred bytes | 1,741,532 | 626,162 | — | Down 64.0% |
| Interaction to next paint | Unknown | Unknown | ≤200 ms | Requires field evidence |

Initial standalone baseline Performance was 60, with 10.06 s LCP and 587 ms blocking time. The matched sessions scored 41, 54, 43 before and 54, 71, 61 after. CPU contention makes the score change and blocking times uncertain. The transfer reduction and lower LCP were consistent across all three pairs. No production traffic, PageSpeed field sample or user interaction percentile was available. The local bundle lacks live Firebase configuration. See [Lighthouse](https://developer.chrome.com/docs/lighthouse/overview/) and [Core Web Vitals](https://web.dev/articles/vitals).

## What changed

- The original entry loaded a roughly 581 kB Firebase configuration bundle and roughly 206 kB of product planning code before the public tour. Rendering the tour first defers both. Production landing tests check that workspace bundles stay off this path. The Firebase chunk still exceeds Vite's 500 kB warning threshold when someone enters the workspace.
- A portrait landing no longer needs a second 182,223-byte landscape illustration for the footer. The asset experiment identified this saving separately. It is included in the measured total above.
- Offscreen spotlight cards previously performed 52 layout reads during 13 simulated pointer events. Visibility checks skip those reads and reduced motion stops the pointer-driven gradient. No long-duration heap study was performed.
- Workspace reads have a 15-second deadline. Polling waits for the preceding response. Browser repository scans select at most 30 files, request them in groups of six and use a 20-second deadline. Failed reads and incomplete trees are disclosed.
- Modern roadmap documents avoid the legacy fallback query. The emulator covered mixed old and new projects. A process-local rate limiter, fixed digest scans and unrestricted cross-task capacity still need representative load testing.

## Next measurements

1. Trace the main headline, fonts and route chunk waterfall on a production-like compressed host. Reduce discovery delay for critical text and defer offscreen demos only after confirming keyboard and fragment navigation. [LCP guidance](https://web.dev/articles/optimize-lcp) separates transfer and render delays.
2. Measure first workspace entry as well as the landing page, including signed-in and signed-out cases. Add a [Vite](https://vite.dev/guide/performance) budget for the public module graph so improvements cannot simply move delays to the first task.
3. With consent, collect privacy-preserving field percentiles by device family for LCP, INP and CLS. Use the 75th percentile and sample size when deciding whether targets hold. Establish queue, database-read and cost limits from a staging workload before a public launch.
