# Publish through GitHub Actions

Permanent URL: https://devblueprint-ai-abk-1022.web.app

Follow the repository's `AGENTS.md`. Firebase Hosting deployment is owned by `.github/workflows/firebase-hosting-merge.yml`, which runs on pushes to `main`. It installs dependencies, runs lint and tests, builds the frontend, and publishes to the live channel using the existing GitHub Actions credentials. Browser Firebase settings come from repository variables.

## Verify and publish

From the repository root:

```sh
npm ci
npm run lint
npm run test
npm run build:client
```

Commit the verified source changes and push to `origin/main` when permitted. If branch protection prevents a direct push, push a branch and create a pull request targeting `main`. The permanent site updates only after that PR reaches `main` and the live deployment workflow succeeds.

Check the deployment run for the exact published commit, then verify the permanent URL's landing page, New Project discovery/review, and authentication/project workflows. A successful local build or push alone is not proof of deployment.

## Preserve production behavior

- Keep `firebase.json`'s `dist` output and SPA rewrite.
- Preserve GitHub Actions secrets and repository variables without printing or replacing them.
- Use the existing Firebase AI Logic client for production project generation; the live site must not depend on a developer's local Express server.
- Keep local deterministic project generation available if Firebase AI Logic is unavailable.
- Do not deploy Firebase directly from the Codex environment or use temporary tunnel URLs for publishing.

The legacy-named `scripts/prepareFirebaseRelease.mjs` now only checks the GitHub Actions publishing configuration and records an ignored release plan. `npm run release:prepare -- --verify` also runs the three required checks. It never calls Firebase deployment APIs or publishes the site.
