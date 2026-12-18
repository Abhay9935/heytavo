# HeyTavo free workspace

Keep Firebase Hosting, Firebase Auth, Firestore projects and the built-in Tavo AI. A Cloudflare Worker provides a second text-only Mentor through Workers AI and checks each saved project's owner through Firestore REST. Supabase Postgres stores the 10 most recent source checkpoints per account and project, private prototype inboxes, staff password hashes and expiring sessions. The exported Node starter still uses SQLite. The free API never calls paid model APIs, accepts provider credentials, executes uploaded code or publishes generated sites.

## Before deployment

Use a new dedicated [Supabase Free project](https://supabase.com/dashboard) and a [Workers Free account](https://dash.cloudflare.com/). Stop if asked to add a payment method, upgrade or activate paid capacity. Check the plans in the dashboards. The Worker cannot determine your billing plan. On a paid account excess usage could incur charges. Keep the Firebase project on its no-billing plan as well. Use the free workers.dev hostname.

1. In Supabase, choose an appropriate region, save the generated database password privately and enable the Data API for the public schema. Run the entire setup.sql in SQL Editor as the project owner. This is an additive setup intended for a new project. The server RPC uses the service role. Tables stay inaccessible to normal API roles. Keep the private heytavo schema outside the exposed schema list.
2. In Workers & Pages, create a Hello World Worker named heytavo-workspace. In Settings → Variables and Secrets add SITE_ORIGIN as text with value https://tavoworkbench.web.app and SUPABASE_URL as the exact project URL from Supabase Connect, such as https://PROJECTREF.supabase.co with no trailing slash. Under Supabase Settings → API Keys, create a dedicated secret key starting with sb_secret_. Enter it directly into the Worker's SUPABASE_SECRET_KEY field with type **Secret**. This key has privileged access to the whole project. Never put it in the repository, browser code, GitHub frontend variables or chat. Use a dedicated project and rotate it if exposed.
3. In Worker Bindings add Workers AI, binding name AI. Disable invocation logging and tracing for this Worker. Use Edit Code to replace the entire starter with the bundled worker.js, save and deploy. To generate this JS from source after npm ci, run the following from the repository root.

```sh
npx --yes wrangler@4.176.0 deploy --config infra/free/wrangler.jsonc --dry-run --outdir "$PWD/.debug/free/output"
```

4. In a browser, open the new Worker URL followed by /api/workspace/health. Look for service heytavo-workspace, freeOnly true, studioConfigured true, mentorConfigured true and runnerConfigured false. Verify routing from a terminal with the following command, replacing the example origin.

```sh
node infra/free/verify.mjs https://heytavo-workspace.example.workers.dev
```

5. The production site `https://tavoworkbench.web.app` uses the verified Worker in `src/services/workspaceTransport.ts` by default. Other origins keep same-origin routing when no override is supplied. To change the service, verify the new origin before updating the production default and test. This endpoint receives Firebase ID tokens. A nonempty `VITE_WORKSPACE_API_ORIGIN` [repository variable](https://github.com/Abhay9935/heytavo/settings/variables/actions) overrides the default for both live sites after a [Hosting rebuild](https://github.com/Abhay9935/heytavo/actions/workflows/firebase-hosting-merge.yml) on main. To disconnect the Worker, remove its default and any override, then rebuild before giving up the hostname. For a separate preview set `VITE_PREVIEW_WORKSPACE_API_ORIGIN` and configure its Worker to accept only that preview's origin.
6. Sign in on the live site. Verify Models, ask a non-greeting text question via Tavo AI → Linked model → Llama 3.3 70B, then save and restore a checkpoint from a saved project's Release Pipeline. With fictional data, create an inbox, submit feedback, log in as its manager, review and log out. Confirm another account cannot view this project. Health alone does not verify inference or signed-in writes.

## Limits and operations

[Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) limits requests and CPU per invocation. [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) has a shared daily neuron allocation and no automatic paid fallback on Workers Free. The service limits each account to four Mentor calls and 60 studio operations per minute. [Supabase Free](https://supabase.com/pricing) has data, storage and transfer limits and may pause inactive projects. Monitor usage, resume paused projects from the dashboard and export important files regularly. Checkpoints are bounded to 500,000 request bytes. Each test inbox allows up to 100 settings revisions, 20 staff and 1,000 submissions. Test inboxes are for the project owner within HeyTavo.

The Worker checks the Firebase ID token signature, audience, issuer and expiry. It does not use an Admin key or check revocation before token expiry. Saved-project operations additionally require Firestore authorization and matching owner ID. The Worker passes through App Check for these Firestore reads when available. The Mentor receives text, project context and recent conversation only on explicit model selection. Cloudflare processes this content. Do not submit sensitive material. Project deletion removes access through Firestore but does not purge the external Supabase copy. Plan database retention and manual cleanup before collecting real data. Automated builds require a separate isolated executor. Use the guided build instructions locally.

## Tests

Run npm run test:studio for the Worker tests with fixture identity keys and upstream services. For PostgreSQL integration use a disposable PostgreSQL 17 Docker container with pgcrypto available, roles anon, authenticated and service_role created and setup.sql applied. Set HEYTAVO_TEST_POSTGRES to its container name when running the test. Never target a production database. Use a new throwaway container each time.
