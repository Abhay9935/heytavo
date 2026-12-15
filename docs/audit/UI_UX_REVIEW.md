# Interface and user experience review

## What a visitor encounters

The opening promise is specific about blueprints and verification. The local tour demonstrates a failing check, an explanation and approval of a fix. A visitor can plan before signing in. The largest trust gap appears when that visitor tries a real build on Firebase Hosting. A model picker needs a working API. The existing manual prompt and acceptance criteria remain useful, but automated execution should be advertised only where a health check supports it.

The dark panels, illustration and warm active controls give the workspace a consistent identity. Keep the color system and use one main action for the current step. The text-heavy guide, multiple tool options and separate instruction panels compete for attention on a narrow phone. Group advanced setup under an expandable heading and show progress, the current task and the next action first. These are design recommendations, pending user testing.

## What changed and what the images show

| Scenario | Before | After | Observation |
|---|---|---|---|
| Sign-in at 390 px | [Header focused](evidence/a17-login-keyboard-before.png) | [Skip link focused](evidence/login-keyboard-after.png) | First Tab now exposes a bypass. Enter moves focus to main. The baseline capture caught the sign-in form still loading. |
| Prompt Studio at 1440 px | [Alpha selected](evidence/frontend-project-link-before.png) | [Beta selected](evidence/frontend-project-link-after.png) | Signing in through a Beta link overrides a cached Alpha selection. |
| Export at 1440 px | [Original](evidence/export-keyboard-before.png) | [Revised](evidence/export-desktop-after.png) | The panel looks similar. Its accessible name, focus containment, Escape behavior and restoration were verified by browser actions. |
| Phone export | — | [360 px](evidence/export-keyboard-after.png) | The browser fixture exercised the download action on a narrow screen. |
| WebKit | [Initial 320 px reference in Chromium](evidence/a15-landing-320.png) | [WebKit tour at 390 px](evidence/a12-webkit-landing-tour.png) | At 320 px the WebKit layout had 314 px available. The final measurement fits that width. See [browser measurements](evidence/browsers.txt). |
| Partial failure | — | [Notification reconciliation](evidence/a06-notification-reconcile.png) | Pending changes temporarily disable duplicate actions. Refresh keeps the action failure visible. |

Other evidence includes the [first-use phone screen](evidence/a31-first-use-mobile.png), [Firefox tour](evidence/a12-firefox-landing-tour.png) and the [Implementation Guide on mobile](evidence/build-guide-360.png).

## Simulated perspectives

These judgments come from scripted journeys and expert walkthroughs. No customers were interviewed. Willingness to pay and retention remain hypotheses.

| Perspective | Friction or opportunity | What to test with people |
|---|---|---|
| First-time planner | The plan-first entry works, yet a newcomer encounters two sets of choices before seeing a concrete outcome. | Give participants five seconds to describe the product. Observe how many can create and save a one-task project without guidance. |
| Returning developer | Losing the intended project on Back or after sign-in damages confidence in the work history. Both flows have regression coverage now. | Ask users to resume yesterday's task on another device. Check whether they can identify the branch, latest evidence and pending approval. |
| Impatient user | Slow reads, repeated clicks and cleared message attachments make retries feel risky. A failed Mentor turn now retains the draft on that page. | Interrupt the network, observe recovery and check for duplicate user messages or provider actions. |
| Team buyer | A reviewable change, its tests and its cost make a stronger purchasing case than the number of tools. | Compare a shared evidence review with the existing handoff. Ask which outcome would justify a paid team workspace. |

## Accessibility scope

Keyboard skip, menu focus, Escape, modal naming, restoration, system color changes and reduced motion received targeted checks. The landing audit scored 100 for automated accessibility. A screen-reader walkthrough, magnification, forced colors, full contrast sampling, physical touch testing and a complete WCAG 2.2 AA review remain outstanding. Keyboard and reflow findings follow [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [WAI dialog guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [NN/g error prevention and recovery](https://www.nngroup.com/articles/ten-usability-heuristics/).
