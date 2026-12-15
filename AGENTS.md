# HeyTavo — Codex Repository Instructions

## Repository purpose
HeyTavo is a React/Vite/TypeScript application backed by Firebase. Use this live URL for deployment verification:

https://tavoworkbench.web.app/?screen=landing

The source-of-truth repository is `Abhay9935/heytavo`, default branch `main`.

## Required verification before publishing
For code changes, use the repository scripts and do not claim success without observed results.

1. `npm ci` when dependencies need a clean install.
2. `npm run lint`
3. `npm run test`
4. `npm run build:client`

Fix failures caused by the requested change before publishing. Do not bypass tests merely to deploy.

## Publishing and deployment
Firebase Hosting deployment is handled by GitHub Actions in `.github/workflows/firebase-hosting-merge.yml`.

When the user explicitly asks to publish, deploy, update the live URL, or make the changes visible on the Firebase URL:

1. Make the requested code changes.
2. Run the verification commands above.
3. Commit the verified changes.
4. Publish the commit to GitHub `main` when the current environment has permission to do so.
5. Do **not** run `firebase deploy` from the Codex cloud environment and do **not** request or create a `GOOGLE_DEPLOY_ACCESS_TOKEN` for normal publishing.
6. GitHub Actions automatically builds and tests `main`, then deploys to the Tavoworkbench live channel and the original Firebase Hosting site.
7. Check the GitHub Actions result when available. A failed workflow means the live site was not updated.
8. Verify the live release at `https://tavoworkbench.web.app/?screen=landing`. Keep `https://devblueprint-ai-abk-1022.web.app` available for existing links and browser-local drafts.

If direct push to `main` is unavailable because of environment or repository restrictions, push a branch and create a pull request targeting `main`. Clearly tell the user that the permanent Firebase URL updates only after the PR reaches `main` and the deployment workflow succeeds.

## Security boundaries
- Never commit `.env`, `.env.local`, Firebase service-account JSON, API keys, access tokens, refresh tokens, or other credentials.
- Never expose secrets in chat, logs, source code, screenshots, or browser output.
- Frontend Firebase `VITE_FIREBASE_*` values are supplied to GitHub Actions as repository variables.
- Firebase deployment credentials are stored as GitHub Actions secrets. Do not replace or print them.
- Do not put privileged Gemini/API credentials in `VITE_` variables.

## Firebase and app constraints
- Firebase project: `devblueprint-ai-abk-1022`.
- Hosting output directory: `dist`.
- Preserve SPA routing through `firebase.json` rewrites.
- Do not reintroduce production dependencies on `localhost`, `127.0.0.1`, LAN IPs, or temporary tunnel hostnames.
- New Project and HeyTavo production flows must continue working without the user's Mac being online.
- Keep Firebase Auth compatible with the stable `web.app` domain.

## Change discipline
- Preserve unrelated working features and existing user data contracts.
- Prefer small, reviewable changes over broad rewrites.
- Do not overwrite working Firebase/Auth/Firestore configuration without evidence it is required.
- Never claim deployment succeeded merely because a build passed; distinguish code verification from GitHub Actions/Firebase deployment verification.
