# Production deployment checklist

## Required services
- Firebase Authentication with Google provider enabled
- Cloud Firestore in production mode
- Firestore Security Rules and indexes deployed from this repository
- Gemini API access for the server-side `GEMINI_API_KEY`
- Cloud Run for the full-stack Node service

## Required environment variables
Frontend build-time variables:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Server runtime variables/secrets:
- `FIREBASE_PROJECT_ID`
- `GEMINI_API_KEY` (store as a Cloud Run secret / Secret Manager reference)
- `APP_BASE_URL` (deployed HeyTavo origin used for safe email/deep links)
- `EMAIL_DELIVERY_ENABLED=true` only when production email is intentionally enabled
- `EMAIL_PROVIDER=resend` (current transport; provider is abstracted in code)
- `EMAIL_PROVIDER_API_KEY` (Secret Manager; never expose to Vite/browser code)
- `EMAIL_FROM` (verified sender identity)
- `NOTIFICATION_ADMIN_SECRET` (Secret Manager; protects trusted product/system publishing endpoints)
- `NOTIFICATION_CRON_SECRET` (Secret Manager; protects digest/retention scheduler endpoint)

Keep `EMAIL_DELIVERY_ENABLED` unset/false during local development. Notification creation and project/repository operations continue safely if email delivery is unavailable.

## Validation before deployment
```bash
npm install
npm run lint
npm run build
npm audit --omit=dev
```

## Firebase rules and indexes
```bash
firebase deploy --only firestore:rules,firestore:indexes
```

## Cloud Run
Buildpacks can use the repository directly because `npm run build` creates both `dist/` and `server.js`, and `npm start` runs the production Node server.

After deploying, add the production domain to Firebase Authentication -> Settings -> Authorized domains.

## Multi-model workspace API

Firebase Hosting serves the frontend. Run the Express workspace API on an HTTPS host with access to a dedicated Docker daemon configured for gVisor (`runsc`). Set the Hosting build's `VITE_WORKSPACE_API_ORIGIN` repository variable to the API's HTTPS origin. Set the API's `WORKSPACE_ALLOWED_ORIGINS` to the Firebase Hosting origins allowed to call it, separated by commas. Vite development and the Express-served frontend can use the same-origin API by leaving the frontend variable unset.

- Give the API Firebase Admin access to the same Firebase project. Keep `WORKSPACE_MODEL_ENCRYPTION_KEY` in the server's secret store and provide the same randomly generated, base64-encoded 32-byte key to every API instance. Keep the key available across restarts so existing connections can be decrypted.
- Configure the existing GitHub OAuth app on the workspace API host using the `GITHUB_OAUTH_*` values and `PRACTICE_APP_ORIGIN`. Register `/api/integrations/github/callback` on that HTTPS host. The current GitHub OAuth integration keeps sessions in process, so keep OAuth and workspace requests on the same instance. Restarting the API can require GitHub reconnection.
- Preload the trusted image named by `WORKSPACE_SANDBOX_IMAGE` with Node, tar, and any dependencies the project's check command needs offline. Use `WORKSPACE_SANDBOX_RUNTIME=runsc` with the dedicated daemon. The workspace won't run repository checks on the API host.
- To show estimated model costs, set `WORKSPACE_MODEL_USD_PER_MILLION` to a JSON object keyed by the exact `provider/modelId`. Each entry needs numeric `input` and `output` rates in USD per million tokens. Set `cacheRead` and `cacheWrite` when the provider charges different rates for cache tokens. The provider account remains the source for actual billing.
- If users should be able to send reviewed support reports, set `WORKSPACE_SUPPORT_EMAIL` and enable the existing email delivery configuration. Reports are sent only after a user reviews the selected details and explicitly submits the report.

Users sign in to HeyTavo with Google and connect OpenAI and Anthropic separately in **Models** using their provider API keys. Model requests are billed to the connection selected for each Build or Mentor call.

## Tavoworkbench Hosting site

1. Run **Deploy HeyTavo to Firebase Hosting** with **publish_tavoworkbench** enabled. The workflow creates the Site ID in `devblueprint-ai-abk-1022` if needed, deploys the same build to both sites, and checks the new homepage and a project deep link.
2. Add `tavoworkbench.web.app` in Firebase Authentication → Settings → Authorized domains. Add it to the production reCAPTCHA Enterprise key's allowed domains for Firebase App Check. Keep the existing hostname in both lists.
3. Test Google sign-in and a project link on `https://tavoworkbench.web.app/`. For a release with the new canonical URL, set the GitHub Actions repository variable `HEY_TAVO_PUBLIC_SITE_URL` to `https://tavoworkbench.web.app/` and run the workflow again. Future production runs then publish to both sites.
4. If the production code runner is enabled, add the new origin to its `ALLOWED_ORIGINS` while keeping the existing origin. If production sends email, set its `APP_BASE_URL` to the new verified origin when switching the canonical URL.

Browser-only drafts belong to the origin where they were created. Keeping the original site online lets existing users return to their drafts during the transition.
