# Firebase access and deployment

HeyTavo's private documents remain restricted to their owning Firebase UID. A working Google login alone does not deploy Firestore rules or repair legacy records.

## Apply the reviewed rules

After pulling the application changes, use Node.js 24 and run from the repository on a machine with your Firebase account:

```bash
npx firebase-tools@latest login
npx firebase-tools@latest deploy --project devblueprint-ai-abk-1022 --only firestore:rules,firestore:indexes
```

The command publishes the checked-in `firestore.rules` and `firestore.indexes.json` to that exact project. Read the rules before deployment and keep the deployment output. The changes preserve owner-only access and additionally verify referenced project ownership on writes. Composite indexes may need time to finish building.

Restart the local app after updating its environment:

```bash
npm run dev -- --open
```

Sign in again, open Projects, and retry cloud loading. Test Error Center by adding a manual error, refreshing, resolving it and refreshing again. Delete a test project, refresh, sign out/in and verify it stays absent.

## If access still fails

1. Verify the Web App configuration and backend project ID both refer to `devblueprint-ai-abk-1022`; keep your existing `.env` values private.
2. In Firebase Authentication, enable Google and authorize the hostname in use, including `localhost` for local development.
3. Confirm in Firestore Console that the intended **(default)** database exists and its published Rules match the repository. General UI errors are friendly; browser developer logs preserve the precise failing operation/collection.
4. For a project that should belong to the signed-in account, compare its `ownerId` with that account's actual Authentication UID. Related blueprint/state records must carry the same `ownerId` and correct `projectId`. Do not copy or reassign documents without verified ownership.
5. Never temporarily publish `allow read, write: if true`. The local emulator regression suite tests that other accounts and unauthenticated callers are denied.

## Privileged server features

Browser Firebase configuration is public configuration. Gemini keys and service-account private keys are server secrets and must never use a `VITE_` prefix.

Cloud Run should use its attached service identity. Local privileged notification/admin features require usable Application Default Credentials or a service-account file outside Git. An empty JSON file is not a credential. Keep private credentials out of this repository and use the deployment's secure environment/secret manager.

The public-token verification path and model requests still require a valid signed-in user's ID token. The app does not create fake users or accept unauthenticated private API requests to work around configuration problems.

## AI tutor cannot generate an answer

The tutor now displays a safe **Support code** and an appropriate Firebase Console link beside Retry. It preserves the question/code/history and retries the original hint, topic, debug or solution action without duplicating the pending question. A successful Hosting deployment does not enable the separate AI provider automatically.

| Support code | Project owner action |
| --- | --- |
| `AI_SETUP` | Open [Firebase AI Logic](https://console.firebase.google.com/project/devblueprint-ai-abk-1022/ailogic). Complete **Get started** for the **Gemini Developer API**, which matches the app's `GoogleAIBackend`. Confirm the Firebase AI Logic API is enabled; allow time for propagation. |
| `AI_APP_CHECK` | Open [App Check](https://console.firebase.google.com/project/devblueprint-ai-abk-1022/appcheck). Check that the deployed Firebase web app is registered with reCAPTCHA Enterprise and that its site key allows both `tavoworkbench.web.app` and `devblueprint-ai-abk-1022.web.app`. Preserve enforcement; do not work around it with a production debug token. |
| `AI_API_KEY` | Review the existing Firebase browser key's API and website restrictions. It must permit Firebase AI Logic (`firebasevertexai.googleapis.com`) from the permanent site. Keep restrictions scoped to the application. |
| `AI_PERMISSION` / `AI_AUTHENTICATION` | Review the denied Firebase request and project access. For an authentication failure, restore the signed-in session and retry. |
| `AI_QUOTA` / `AI_BILLING` | Review provider usage, quota or billing status in AI Logic. A model change cannot repair a project-wide quota/billing rejection. |
| `AI_MODEL` | Verify that the configured models are supported and accessible to this project. The client uses `PRIMARY_MODEL` and `FALLBACK_MODEL` in `src/firebase/aiLogicService.ts`; model-specific failures can use the fallback. |
| `AI_NETWORK` / `AI_TIMEOUT` | Check connectivity and whether browser/network filters block Google AI or reCAPTCHA. Retry once the connection is stable. |
| `AI_INPUT` / `AI_RESPONSE` | Reduce the question/code size or rephrase a response the provider could not complete. |
| `AI_UNKNOWN` | Share the on-page support code and the failing action with the project owner. Never share keys, ID tokens or private code to diagnose access. |

Configuration/access failures stop immediately instead of being hidden behind a second model failure. Transient/model-specific failures retain fallback support. Diagnostics contain only a category, allowlisted SDK error code and optional HTTP status; raw provider errors/request URLs are not displayed or logged by the tutor.

The recovery tests use controlled provider failures; they do not certify live provider access. The Codex environment's Google egress restriction prevented a real Firebase AI request during this repair, so the user's on-page support code is needed to identify any remaining live configuration issue. No Firebase deployment credential or privileged Gemini key is required in the browser.
