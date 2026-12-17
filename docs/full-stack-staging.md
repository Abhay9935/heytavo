# Workspace audit and staged release

## Baseline and priorities

At 3f16e0e the React/Vite Firebase site served HTML at the workspace models URL. Express has Firebase-authenticated API handlers, encrypted provider credentials, GitHub integration and a review-gated sandbox runner. Static Hosting has no rewrite to that process. The runner requires a configured isolation image. Keep these capabilities separate from Firebase AI Logic and from local browser drafts. Firestore project ownership rules and existing projects must stay intact.

1. P0 Distinguish unavailable workspace API, unconfigured runner and untested credentials. Add reconnect and recovery. Never execute generated shell text.
2. P1 Correct project inference and draft lifecycle. A minimal doctor clinic brief captured "my doctor clinic" as audience. Adding "practice hours" generated learning_sessions and split a single staff rule into three roles. The live initial AI question worked on this attempt.
3. P0 Provide an opt-in free staging path for one reviewed application stack with durable storage, authentication, scoped access and release checks. Keep the generated site separate from Firebase Hosting.
4. P1 Exercise build, preview, database, concurrent decisions, release and recovery through the UI. Record remaining blockers and ship only verified changes.

## Private staging setup

Use Node 24 and the repository lockfile. Run `npm ci` once, then `npm run build:client` and `npm run studio`. Open [private staging](http://127.0.0.1:3417/?screen=landing) on the same machine. This is a single-operator development service. Keep it bound to loopback. Do not tunnel it, deploy it to Firebase Hosting or expose it to other users.

Local configuration example for the server process

```dotenv
STUDIO_PORT=3417
WORKSPACE_SANDBOX_IMAGE=node:24-bookworm-slim
WORKSPACE_SANDBOX_RUNTIME=runsc
```

The runner needs Docker with gVisor registered and a trusted, preinstalled Node 24 image including tar. No runtime pulls or installs occur. The host administrator controls this image. The rest of staging can operate without Docker. The existing hosted workspace uses separate Firebase Admin, encrypted model storage and runner configuration in `.env.example` and `infra/workspace`. The optional frontend variable `VITE_WORKSPACE_API_ORIGIN` must identify an HTTPS API origin. Leave it unset for same-origin use. Never put a provider token in Vite variables. This local server does not authenticate Firebase users or proxy linked models.

## User workflow

1. Start at Plan my project. Describe the intended product and answer the questions. A new project parks the previous draft, including any unsent reply. Guests keep drafts in the current tab. Signed-in drafts belong to the browser and account. The original saved blueprint remains untouched when duplicating as a draft.
2. Review the blueprint, name the project, approve it and choose a tool. Open Planned scope to inspect routes, data and open decisions or download JSON. The selected tool records a preference. It does not grant access to that provider.
3. In Build a prototype, choose Open file editor for local experiments. Only the three entry files power the sandbox. Other paths are available to edit, export, checkpoint and test. Run checks sends the displayed file set to private staging. Use explicit .test.mjs files for assertions. A syntax-only result cannot verify application behavior.
4. Alternatively, generate a request inbox. Customize the form, inspect the migration and explicitly approve it. Choose a new manager username and password for this fictional project. Create database and run makes a real preview. Submit a fictional request, sign in to the staff section and inspect the private API. Managers can create reviewers. Both roles can make a single decision on a pending request.
5. Update staging preview writes a settings revision. Roll back settings restores the previous version without reverting the database. Export Node starter downloads a standalone tar file. It contains the reviewed application, migration, tests, configuration and README. It excludes accounts, records, session material and secrets. For a first standalone run supply MANAGER_LOGIN and MANAGER_PASSWORD privately, then run `node server.mjs` with the extracted folder as working directory. The binding is loopback only. Use `node --test records.test.mjs` to check the extracted code.
6. Saved projects can also access Build a prototype under Release Pipeline. That page's checklist remains user-reported. Firebase preview channels serve only the static client. A real private backend is required for checks and the running inbox.

## Execution and storage

- `server/studio.ts` serves dist. It verifies the loopback host and request origin and requires the studio request header. An opaque HttpOnly, SameSite cookie scopes projects to one browser profile for 30 days. Loss of the cookie breaks access to old checkpoints through the UI. Server data lives under .debug/studio/<port> and is excluded from Git. Keep private backups outside the checkout when needed. Browser draft files are separate.
- Checkpoints are full snapshots, limited to 50 per project, 60 files per snapshot and 500,000 serialized characters. The server rejects unsafe paths and never loads these files as modules. The existing sandbox runs Node syntax checks and tests inside gVisor, with no network, no host project mount, a read-only root, bounded temporary space, 512 MiB memory, one CPU, 128 processes, a 45-second wall limit and bounded logs. One job runs at a time. Additional jobs receive 429. Cancellation asks Docker to remove that job. Dependency installation and arbitrary dev servers are unavailable.
- `server/studioData.ts` serves the reviewed, fixed request workflow under per-project preview URLs. It applies presentation settings only. No uploaded JS or SQL runs on the host. Export and preview share the same server, HTML, styles, client script, API and migration. Editable browser files are independent of this template.
- The Node SQLite migration in `src/studio/records/schema.sql` uses strict tables, foreign keys, unique references and indexes. Decisions use a conditional update on pending rows. Staff passwords use per-user salt and scrypt. Sessions use random tokens, stored as digests with a one-hour expiration. Access checks execute on the server. Only managers can grant reviewer access. Public submissions and sign-ins have local rate limits. This starter has no recovery email, account disabling, retention jobs or public TLS configuration. Use fictional data only.
- `npm run test:studio` runs plan and backend checks. `python3 -u scripts/studioBrowser.py` uses Python Playwright and Chromium with a separate temporary server on 3423. Run the client build first. The test starts from the landing page without Firebase credentials, uses normal UI interactions and restarts the server for a fresh-session persistence check. Override STUDIO_TEST_PORT or CHROMIUM_EXECUTABLE if necessary. Screenshots and the browser download are in .debug/studio-browser. The broader repository browser suites use fixtures and are separate from this staging journey.

## Release and recovery

Keep production on its current commit during staging. Review the pull request, build logs and Firebase preview. Before a production release, verify authenticated project creation and Firebase App Check with an authorized test account, configure a separately hosted workspace if desired, and verify provider and runner status. No paid setup is authorized. For rollback, close the staging PR or revert its merge through normal review and rerun the Hosting workflow. For private data recovery stop the server, back up the current data folder, restore a known-good copy for the same port and session, restart and check health. Never reset Firestore projects to roll back this client.
