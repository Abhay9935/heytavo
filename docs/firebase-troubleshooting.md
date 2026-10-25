# Firebase access and deployment

DevMentor's private documents remain restricted to their owning Firebase UID. A working Google login alone does not deploy Firestore rules or repair legacy records.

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
