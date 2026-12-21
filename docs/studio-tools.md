# HeyTavo Studio

Open **Build → HeyTavo Studio** with a project selected, or **Build a prototype → Open HeyTavo Studio** after approving a blueprint. Only `index.html`, `styles.css` and `script.js` power the browser preview. Use fictional inputs. Draft tools do not deploy code.

| Tool | Try it | Scope |
| --- | --- | --- |
| Simulation | Set the expected new text to “Interaction works” in a fresh draft. Run, change the handler and replay. | The sandbox discovers up to 40 visible controls and runs up to eight actions against a fresh copy. It checks the result after short observation delays. Offline mode changes the connectivity signal and rejects fetch calls. Only **Plan with AI** sends the goal, labels and project context to the mentor. |
| Code DNA | Click a preview element, then a file and line to open the source. | Direct event registrations depend on browser stack support. Markup, selectors and test links are candidates. Attempted fetch paths come from the last simulation. Planned contracts come from the blueprint. |
| Variants | Try each of three designs. Mix markup, style and behavior and test the combined draft. | Built-in examples append one widget. Custom AI sends the description and project context. Review its code before running. Approval replaces the three entry files and preserves the other files. |
| Time Travel | Name a version, compare files or run two previews and confirm a restore. | Up to 20 recent versions per browser, account and project. Large drafts keep fewer. Approval preserves the previous files. Export important work separately. Clearing local drafts clears this history. |
| Forecast | Increase users, query duration or spike size to see how cost and pool demand change. | Source size and preview timing are local observations. Traffic, database demand and 30-day charges are estimates based on the entered assumptions. |
| Learn | Approve an edit, inspect the explanation and reproduce a changed line. | Enable automatic lessons here for future AI approvals. Practice answers leave the draft unchanged. |

## Request inbox

Under **Generate request inbox**, expand **Simulate visitors and inspect inbox code**. This tests a private read, initial submission, duplicate retry, manager sign-in, decline and a conflicting acceptance. The last check verifies a single declined record. The source map describes the downloadable Node starter.

Node staging uses an in-memory SQLite database. For the Express build, ship `src/studio/records/records.mjs` and `schema.sql` together at their original relative paths. The separate workspace host package already includes its schema. For the free hosted stack, apply the updated [workspace SQL](../infra/free/setup.sql) and release the [Worker](../infra/free/worker.ts) before enabling the new client. PostgreSQL exercises the existing RPC in a separate scope and rolls back simulated rows. PostgreSQL sequence numbers may advance. Existing inbox rows are never used as fixtures.

## Verification

- `npm test` includes validation of plans, source matches, composition, version retention, forecasts, authorization and SQLite behavior.
- `npm run test:studio:tools` uses an isolated Vite fixture, Chromium and controlled model replies. Screenshots go to `.debug/living/`.
- `npm run build:client` followed by `python3 scripts/studioBrowser.py` exercises the built client and local staging including database restart. This requires Python Playwright and the [private runner prerequisites](full-stack-staging.md#private-staging-setup).
- For complete Worker database checks, use the [disposable PostgreSQL test procedure](../infra/free/README.md#tests).

## Production checks

The main release workflow checks both Firebase Hosting sites. A release with the commit trailer `Verify-Studio-AI: yes` also executes `scripts/checkLiveStudio.mjs` against each Firebase domain in a new Chrome guest profile. It uses a fictional local project and makes two explicit AI requests per domain through the production UI. The check requires both HTTP success from Firebase AI Logic and valid results in Studio. It records HTTP statuses, known error categories and blocked CSP directives without logging model input, credentials or raw error messages. Provider warnings mean the model path still needs verification. The check never executes model-generated code or modifies real user projects.
