# Connect real C/C++ execution to DevMentor

The frontend and authenticated Judge0 gateway are implemented. **Live C execution is not complete until you deploy the gateway, connect a real Judge0 service, and verify an authenticated Run on the permanent site.** Firebase Hosting serves static files; it cannot compile C. The gateway never compiles or runs learner source itself.

## Recommended beginner setup

Use a managed Judge0 CE-compatible service for the isolated compiler and Render for the small authentication gateway. The website remains https://devblueprint-ai-abk-1022.web.app. Render supplies a stable backend hostname; no tunnel is involved.

### 1. Obtain a managed Judge0 endpoint

Start at [Judge0](https://judge0.com/) and choose a managed provider/plan. Review its pricing and quotas before subscribing: a submission on the standalone native bank runs two public and four hidden cases (six provider executions); older problems with explicit C adapters may use a different published case count. No subscription is created by this code change.

The adapter uses Judge0 CE C (GCC) language ID **50** and C++ (G++) ID **54**. Confirm those IDs with the provider. It must enforce isolated temporary filesystems, no host secrets/metadata access, disabled network, CPU/wall/memory/process/output limits and sandbox cleanup. The gateway sends those limits; sending JSON alone does not establish provider isolation.

Keep the service's base HTTPS URL and API credential in your hosting settings. Do not paste credentials into chat, source, GitHub variables or the frontend. For RapidAPI, use the provider URL shown in your subscription and its RapidAPI key. For self-hosted Judge0, use `JUDGE0_AUTH_TOKEN` instead; leave `JUDGE0_RAPIDAPI_KEY` unset. Only one auth method may be configured.

### 2. Deploy the gateway

[Deploy the repository's gateway blueprint on Render](https://render.com/deploy?repo=https://github.com/Abhay9935/devmentor-ai).

The root `render.yaml` selects the dedicated `infra/execution/Dockerfile`, a free web-service plan, `/health`, and the existing Firebase project. Free services can sleep; initial requests can take longer. Review Render's current terms before choosing a different plan.

Provide these server-side settings in Render:

| Setting                      | Value                                                         |
| ---------------------------- | ------------------------------------------------------------- |
| `FIREBASE_PROJECT_ID`        | `devblueprint-ai-abk-1022` (already supplied)                 |
| `ALLOWED_ORIGINS`            | `https://devblueprint-ai-abk-1022.web.app` (already supplied) |
| `JUDGE0_API_URL`             | Your managed provider's HTTPS base URL                        |
| `JUDGE0_RAPIDAPI_KEY`        | Your RapidAPI credential, stored only as a Render secret      |
| `JUDGE0_ISOLATION_CONFIRMED` | `true` only after verifying the sandbox controls in step 1    |

No Firebase service-account private key, Firebase deployment token or Gemini key is needed in this gateway. Firebase identity validation uses Google's public signing keys and checks project/audience, signature and expiry. The gateway must be able to reach those keys and Judge0. It does not perform privileged token-revocation lookups; normal token expiry applies. Existing DevMentor authentication and Firestore rules are unchanged.

After deployment, copy Render's **actual assigned service URL**. Do not guess its name. Its `/health` response should identify the DevMentor gateway and report `runnerConfigured: true`. This confirms local configuration, not successful provider execution.

### 3. Connect the permanent frontend

In [GitHub Actions variables](https://github.com/Abhay9935/devmentor-ai/settings/variables/actions), create the repository variable:

- Name: `VITE_CODE_EXECUTION_URL`
- Value: your gateway's actual HTTPS URL followed by `/api/code-execution`

This URL is public configuration. **Do not put a provider key in it.** The workflow already reads this variable. The client sends the Firebase ID token only to this trusted gateway; the gateway sends its own provider credential to Judge0 and never forwards the Firebase token there.

If you want me to connect it in a follow-up, share only the public gateway URL after creating the service; keep provider credentials in Render.

Run [Deploy DevMentor to Firebase Hosting](https://github.com/Abhay9935/devmentor-ai/actions/workflows/firebase-hosting-merge.yml) using **Run workflow** on `main`, or publish a new verified commit. Wait for deployment success, then refresh the permanent URL. If the variable is blank, existing same-origin backend behavior is preserved; the current static Hosting deployment will report execution unavailable.

### 4. Verify actual execution

Sign in, open Practice → **Open code playground**, and select C.

1. Run the default program: expect `Hello, DevMentor!` and successful completion.
2. Use the input template, enter `5`, and run: expect `5`. Change the expression to `n * n`: expect `25`.
3. Read two integers with `scanf`, enter `5 10`: expect `15`.
4. Remove a semicolon: expect a real **Compilation Error**, a `main.c` location and useful compiler text. **Explain Error** opens the existing contextual tutor; AI availability is a separate Firebase AI Logic setup.
5. Run `int main(void) { while (1) {} }`: expect **Time Limit Exceeded**.
6. Open **Sum Two Integers**. Run Public Tests, then Submit a general solution. A correct submission must pass all six tests before showing Accepted. A program hardcoded to the samples should fail hidden cases. Hidden input/output never appears in the response.
7. Switch C ↔ C++, refresh, check per-language drafts, cancel a reset/template replacement, and test a 390px viewport.

This live verification is still required. Controlled browser/provider tests and local Docker compiler checks do not prove the hosted provider works.

## Execution and safety details

- C: `.c`, GCC, `-std=c17 -Wall -Wextra`; C++: `.cpp`, G++, `-std=c++17 -Wall -Wextra`.
- Limits: 2 seconds CPU, 3 seconds runtime wall time, 128 MiB memory, 16 processes/threads, 62 KiB per output file. Provider queue time has a separate bounded gateway deadline.
- Judge0 enforces compiler isolation and filesystem cleanup. Provider submission-retention rules still apply to the submitted source and input; no claim is made that a managed service immediately deletes its database record.
- Judge0 does not always distinguish memory exhaustion from other runtime failures. The UI supports Memory Limit Exceeded when an authoritative provider explicitly reports it; the CE adapter does not guess that an arbitrary segmentation fault was an out-of-memory error.
- The UI uses a combined compiling/running state because Judge0's processing status does not expose a reliable separate compiler-start/runtime-start event. Cancel request stops waiting; it does not claim to kill an already queued remote job. The sandbox's limits still terminate the program.
- Only known practice IDs can submit. The standalone native bank uses four server-generated hidden cases per problem; older C adapters preserve their own published counts. These suites use independent trusted JavaScript references. They remain server-only. Judging verifies program behavior, not whether a required pedagogical algorithm was used internally.
- Public-test runs never mark a solution Accepted. Successful hidden judging is required. Actual attempts use atomic Firestore increments; solved-language sets use unions. Existing owner-scoped rules and legacy progress are preserved, including solving the same problem in both C and C++.
- Gateway requests are Firebase authenticated, origin restricted, bounded and rate limited; one active execution per account is allowed. Provider URLs are fixed server-side, redirect following is disabled, and learner-supplied compiler/network/resource settings are ignored.
- Diagnostic paths are reduced to useful filenames. Tokens, provider headers, hidden stdin/stdout/stderr and infrastructure exceptions are not returned.

## Verification performed in this workspace

- Real GCC/G++ smoke programs run in nonroot Docker containers with no host mounts, disabled network, read-only image filesystem, bounded scratch space, 128 MiB memory, 16 processes and CPU/file limits: Hello World, square input, multiple values, fgets/getchar, compilation errors, infinite loop, runtime signal, output cap, C++ and no host credentials/metadata access.
- The separate production gateway Docker image builds and starts as a nonroot user without Firebase private credentials. Loopback HTTP checks verify health, exact-origin CORS and rejection of missing/invalid sign-in tokens; no C compiler is installed in that image.
- Lint, the full repository test suite, client/server/gateway builds, and the 36-screen browser audit (three data modes, eight widths) passed.
- Unit checks cover all 32 reference suites, separate compilers, limits, malformed results, hidden-data privacy, public tests versus Accepted submissions, language/token/template behavior, URL validation, atomic progress semantics and unauthorized requests.
- Browser checks use controlled Auth, Firestore, AI and execution responses. Real authenticated production execution remains dependent on the hosting setup above.

The main website continues to publish through the existing GitHub Actions Firebase Hosting workflow. No direct Codex Firebase deployment or temporary site URL is used.

## C missing from an older practice problem

The editor's options come from that problem's `supportedLanguages`, ordered and labeled through the shared `editorLanguages` registry. Being in the global language filter is not sufficient. The original **Sum From One to N** (`DM0001`, `sum-from-one-to-n`) still had the five-language function-based list, despite C existing in the registry and the deployed native playground. This was a per-problem capability omission, not an old Firebase deployment.

Seven compatible integer-math problems now have explicit C stdin/stdout adapters: Sum From One to N, Digit Sum Steps, Greatest Common Divisor, Count Primes Up To N, Fast Recursive Power, Climbing Steps, and Debug: Missing Last Value. They retain their original IDs, routes, JavaScript function tests and other language behavior. Their C starters read the appropriate integer inputs but do not contain the solution. Language-specific exercises are not enabled through a blanket toggle.

`nativeExecution.c` supplies per-language I/O. The same resolver is used by the editor and trusted gateway; enabling C therefore also supplies real public/hidden suite definitions. The legacy C++ function-problem capabilities are unchanged. Existing standalone C/C++ problems still use their shared stdio mode. C uses internal ID `c`, `.c`, GCC/50; C++ remains `cpp`, `.cpp`, G++/54.

For **Sum From One to N**, C has three public cases and five private cases (eight executions per Submit). Other adapters preserve their published hidden-case counts, so provider usage varies by problem. JavaScript still uses its original three browser-worker samples. Python and C drafts remain separate and C preference survives refresh.

The exact-route browser regression checks options, placeholder starter, persistence, input, run/submission wiring, `main.c` diagnostics, timeout/runtime states, AI context and six viewport widths using controlled external responses. Real GCC container tests independently verify `5 → 15` and `1000000 → 500000500000`. Authenticated production compilation still requires the hosted gateway described above; these tests do not establish a live provider connection.
