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

## Tavoworkbench Hosting site

1. Run **Deploy HeyTavo to Firebase Hosting** with **publish_tavoworkbench** enabled. The workflow creates the Site ID in `devblueprint-ai-abk-1022` if needed, deploys the same build to both sites, and checks the new homepage and a project deep link.
2. Add `tavoworkbench.web.app` in Firebase Authentication → Settings → Authorized domains. Add it to the production reCAPTCHA Enterprise key's allowed domains for Firebase App Check. Keep the existing hostname in both lists.
3. Test Google sign-in and a project link on `https://tavoworkbench.web.app/`. For a release with the new canonical URL, set the GitHub Actions repository variable `HEY_TAVO_PUBLIC_SITE_URL` to `https://tavoworkbench.web.app/` and run the workflow again. Future production runs then publish to both sites.
4. If the production code runner is enabled, add the new origin to its `ALLOWED_ORIGINS` while keeping the existing origin. If production sends email, set its `APP_BASE_URL` to the new verified origin when switching the canonical URL.

Browser-only drafts belong to the origin where they were created. Keeping the original site online lets existing users return to their drafts during the transition.
