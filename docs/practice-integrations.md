# Practice diagnostics, GitHub and Codeforces

The permanent website remains https://devblueprint-ai-abk-1022.web.app. Firebase Hosting serves the frontend; authenticated integrations run on the optional Node gateway described in [c-runner-hosting.md](c-runner-hosting.md). Pushing main deploys the frontend through the existing GitHub Action. It does not provision an OAuth App, Render service or Judge0 account.

## What the editor does

Run populates **Problems** from compiler/parser/runtime output. GCC/G++, javac, TypeScript diagnostic format, Java/JavaScript stacks and Python tracebacks share a typed diagnostic model. It never asks AI to invent source locations. Header/library frames and out-of-range lines stay in the panel without false inline markers. Old markers clear when the source changes. The existing textarea, syntax colors, gutter, indentation, fullscreen and shortcuts remain intact; there is no replacement editor dependency.

Gutter dots have the original diagnostic as a hover message. Red underlines identify reported columns (or the start of a reported line when no column exists). **Go to Line** focuses and selects that position, including in a scrolled editor. **Explain** sends bounded authoritative diagnostics, source, language and problem context to the existing Mentor AI, after the learner sends the question. A deterministic beginner explanation is available even when AI is offline.

A deliberately narrow missing-semicolon correction recognizes simple C/C++ declarations and printf/scanf/puts statements. The compiler's reported line remains authoritative, even when the preceding statement is the likely cause. **Show Suggested Fix** previews the exact change. **Apply Suggested Fix** is explicit and refuses an obsolete source snapshot. Other errors never receive an automatic patch.

JavaScript and TypeScript run an on-demand compiler syntax check in a separate worker. The repository's TypeScript 7 executable currently has no browser compiler API, so a pinned TypeScript 5.9 API alias is used exclusively for this lazy syntax worker. `npm run lint` explicitly invokes the existing TypeScript 7 executable to avoid npm bin alias collisions. The compiler worker is about 3.5 MB uncompressed and is not downloaded on the landing page or for C/C++ runs. This syntax pass is not full project type checking. JavaScript visible samples still execute in the existing browser worker; real worker offsets are mapped back to source lines. Python/Java/SQL retain editing support and parse authoritative diagnostics when available; this change does not falsely enable an unconfigured runtime for those languages.

Public test failures show expected and actual output and an explanation action with public input. Hidden inputs/outputs never enter the browser, tutor context or publishing payload. A hidden failure without an exposed case index is described without inventing a case number.

## Connect the hosted backend

1. Create the Render gateway using the existing [hosting guide](c-runner-hosting.md). It can provide GitHub/Codeforces services before Judge0 is configured. Keep `FIREBASE_PROJECT_ID=devblueprint-ai-abk-1022` and `ALLOWED_ORIGINS=https://devblueprint-ai-abk-1022.web.app`.
2. Set the **public** GitHub Actions repository variable `VITE_CODE_EXECUTION_URL` to `https://YOUR-GATEWAY/api/code-execution`. Both execution and integrations use this same authenticated origin. Never put a GitHub/Judge0 secret in this variable.
3. Re-run the existing main deployment workflow so Vite includes this public URL. The website URL does not change.
4. Test `https://YOUR-GATEWAY/health`, then the website. Missing backend/configuration produces an actionable message and preserves source; it never reports a successful publish.

## Configure GitHub OAuth (owner setup, once)

In GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**:

- Name: `DevMentor AI practice`
- Homepage: `https://devblueprint-ai-abk-1022.web.app`
- Authorization callback: `https://YOUR-GATEWAY/api/integrations/github/callback`

Set these on Render's **Environment** page, never in source, chat, Firebase browser variables or Firestore:

```
PRACTICE_APP_ORIGIN=https://devblueprint-ai-abk-1022.web.app
GITHUB_OAUTH_CLIENT_ID=<OAuth App client ID>
GITHUB_OAUTH_CLIENT_SECRET=<OAuth App secret>
GITHUB_OAUTH_CALLBACK_URL=https://YOUR-GATEWAY/api/integrations/github/callback
GITHUB_OAUTH_PRIVATE_REPOS=false
```

Redeploy the gateway. The default `public_repo` scope allows publishing to writable public repositories. OAuth Apps use GitHub's broad repository scope; supporting private repositories requires deliberately enabling `GITHUB_OAUTH_PRIVATE_REPOS=true`, then reconnecting to approve `repo`. Organizations may require additional OAuth approval. The UI lists writable, non-archived repositories returned by GitHub, with up to 1,000 repositories and 500 branch suggestions; an existing branch can also be typed. Create and initialize an empty repository on GitHub before selecting it here.

Firebase ID tokens authenticate the learner to the backend. A random, short-lived, single-use OAuth state binds the connection to that Firebase UID and exact return origin. Only the backend exchanges the authorization code and calls GitHub with its access token. The frontend receives connection status and destination/result metadata, never a GitHub token. Source is saved locally before opening the publishing flow and survives the GitHub redirect.

The server-only OAuth vault is intentionally **ephemeral, single instance**, with a one-hour connection TTL. Restarting the backend requires reconnecting. Expiry removes the local token, not the GitHub authorization grant. **Disconnect GitHub** deletes the local connection and attempts GitHub's official token revocation endpoint. Users can always revoke the App in GitHub Settings → Applications. Use an encrypted shared server-side vault with a key managed by the host before running multiple backend instances. Do not substitute browser or Firestore token storage.

### Publish consent and conflict behavior

Under **Publish solution → Push to GitHub**, select repository, branch and `solutions/...` source path. Review the destination, commit message and exact source, then confirm **Push**. This action is also available before acceptance, with status stated honestly. It does not publish automatically after a test.

The backend allows only learner source extensions under `solutions/`; it never accepts extra files, workflow paths, `.env`, JSON credential files, hidden tests or frontend/provider tokens as publishing fields. A narrow credential-pattern check additionally rejects obvious private keys and known token/key formats in source. Review your source: arbitrary application secrets cannot be recognized reliably by any pattern check.

If a file exists, choose **Create New Version** or **Replace Existing File**. Replacement requires the SHA observed during review; a changed SHA forces another review. A new version has a unique timestamp/random suffix, leaving the original untouched. All writes use GitHub's supported Contents API with the source's exact UTF-8 bytes. Protected branch errors offer an explicit **Create branch & pull request** action using supported refs/Contents/pulls endpoints. There is no force push. If the commit succeeds but PR creation fails, the UI reports that partial outcome and links the committed file; it does not claim a PR exists. After a network timeout, inspect GitHub before retrying because a remote write may already have succeeded.

Optional metadata files and automatic publishing preferences are not enabled. Nothing beyond the reviewed source file is committed.

## Codeforces assisted workflow

No Codeforces keys, login, passwords, cookies or private APIs are used. The backend queries only official public `user.info`, `contest.standings` and `user.status`. It serializes calls at least 2.1 seconds apart and caches results for 20 seconds. The host must be able to reach `https://codeforces.com/api/`. Platform outages/limits are recoverable errors.

1. In **Publish solution → Submit to Codeforces**, link a public handle. This is a public profile link, not proof that the signed-in learner owns that account.
2. Use an existing curated `PracticeProblem.competitive` mapping, or explicitly choose a contest ID/index and **Verify problem on Codeforces**. For example, contest `4`, index `A` resolves to **Watermelon**. The official name and contest are shown before copying. A user-selected destination does not claim it is equivalent to an unrelated DevMentor problem. The handle/mapping are stored under the current UID on this device; no private account sessions are stored.
3. Select C, C++, Java, Python or JavaScript. Language-family matching is isolated in `competitivePlatforms.ts`; versions are described rather than hardcoded numeric submission IDs. TypeScript and SQL have no claimed Codeforces mapping.
4. **Submit to Codeforces** copies the exact current source and opens `https://codeforces.com/contest/4/submit?problemIndex=A` for this example. In the official form, select the current matching compiler, paste and submit. Clipboard or popup failures give manual recovery; DevMentor does not claim to have submitted.
5. **Check Codeforces Result** retrieves up to 100 recent public submissions and shows the selected problem's real reported verdicts, language, time, memory and submission links. Rating/rank and recent-window distinct accepted count are labeled accordingly, not as an all-time solved count.

Recent candidates must match handle, contest, index, timestamp after the assisted attempt and compatible language family. Multiple candidates remain ambiguous. Even a unique public candidate cannot prove source identity or handle ownership; it never automatically marks a DevMentor problem solved. Native judged progress and external observations remain separate. The adapter explicitly exposes `supportsSubmission: false` with no `submitSolution` implementation. There is no undocumented submission endpoint or credential automation.

## Verification and production limits

`npm run test:practice` covers diagnostic parsing/safe fixes, real JS/TS parser diagnostics, GitHub OAuth state/UID isolation, exact source writes, conflict races/version paths, protected branches/PRs, credential/path restrictions, official Codeforces routes/rate cache/language/time matching and authenticated HTTP boundaries. `AUDIT_PRACTICE_ONLY=1 npm run test:browser` checks actual rendered editor markers, navigation, fix consent, stale markers, real JS parser/runtime mapping, public failures, controlled GitHub and Codeforces dialogs, clipboard, mobile and refresh. Controlled provider fixtures are not live external writes/submissions.

A genuine live GitHub publish requires the OAuth App/backend and a learner-approved repository. A genuine Codeforces verdict requires a reachable official API and a real manual official submission. Judge0 still requires its separately hosted/configured service. Never report these live behaviors verified just because the frontend or fixture tests passed. No passwords or deployment credentials need to be shared in chat.
