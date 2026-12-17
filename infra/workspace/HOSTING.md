# HeyTavo workspace on one Linux host

This package prepares a server. It does not buy hosting, enable billing, publish an app or change Firebase. Keep using Firebase Hosting for the website. Project planning through Firebase AI Logic and App Check is independent of this server. The linked model feature requires a provider API account with available quota. A ChatGPT Business subscription alone does not supply OpenAI API credits. Provider usage, hosting and Firebase operations may cost money. Stay within existing free quotas and leave paid features disconnected if cost must stay zero.

## Check the archive without credentials

Use Linux and Node.js 24. Unzip the archive into an empty directory, then run

```sh
sha256sum -c SHA256SUMS
npm ci --omit=dev --ignore-scripts --no-fund --no-audit
node check.mjs workspace.mjs
node check.mjs workspace.mjs --mentor-only
```

These checks bind temporarily to loopback port 3495 with ephemeral test settings. They cover public health, CORS and signed-out requests. They do not make AI calls or verify your cloud identity. To rebuild the zip from the HeyTavo repository after npm ci, run `bash infra/workspace/package-host.sh`.

## Configure a server when one is available

1. Use a dedicated single Linux instance with a persistent local disk. Install Node 24 and Caddy. For isolated tests install Docker and register gVisor as the runsc runtime. Preload node:24-bookworm-slim. Run a test container under the service identity. Use a dedicated isolated Docker daemon. Docker socket access can confer root privileges. Never mount the host filesystem, credentials or socket into project containers. If Docker or runsc is missing, checks stay unavailable.
2. Create a dedicated unprivileged heytavo user and group. Install the checked directory including node_modules under /opt/heytavo, read-only for that user. Create /var/lib/heytavo as a private directory owned by that user with mode 0700. Monitor space, apply disk quotas and back it up. Use one process per data directory. Deleting or transferring a Firebase project removes access to its files. Arrange separate retention and deletion of the on-disk copy. Use fictional inbox records only.
3. Copy host.env.example to /etc/heytavo/host.env with mode 0600 for systemd. Set WORKSPACE_ALLOWED_ORIGINS to exact comma-separated HTTPS origins without spaces or trailing slashes. Use a dedicated preview deployment and its exact Firebase PR origin first. For the production service use https://tavoworkbench.web.app and add https://devblueprint-ai-abk-1022.web.app only if supporting legacy links. PRACTICE_APP_ORIGIN is the matching frontend origin for OAuth redirects.
4. Give the service identity Firebase Auth user read permission for revocation checks and scoped Firestore data read/write access for HeyTavo in devblueprint-ai-abk-1022. Use application default credentials. If needed, point GOOGLE_APPLICATION_CREDENTIALS at a protected file readable only by the service. Keep credentials outside web roots and source control. Provide WORKSPACE_MODEL_ENCRYPTION_KEY through a secret manager as 32 random bytes encoded in standard base64. Keep a secure backup and reuse the same key for existing encrypted connections. Never expose server settings as VITE variables. Use separate Firebase data and service identities for untrusted testing. A separate URL alone does not separate Firestore data.
5. For repository builds, register a GitHub OAuth app and set the three GITHUB_OAUTH values. Set the callback to your API origin followed by /api/integrations/github/callback. GitHub sessions and inbox staff sessions require a new sign-in after a restart. Repository checks also need a linked model and a saved project. Do not configure paid services for a free-only trial.
6. Install heytavo.service in /etc/systemd/system, checking the Node path and Docker access for the service user. Run `systemctl daemon-reload` and `systemctl enable --now heytavo`. The entry point start.mjs checks Auth and Firestore read access with random missing IDs, then binds to 127.0.0.1 on port 3001. Check service logs for the failing step if startup stops. Serve the service through Caddy using your own DNS name in Caddyfile.example. Expose only HTTPS and certificate validation ports. Limit request rates at the edge. Never log authorization headers or request bodies. Do not serve the package directory or forward the local staging port.
7. Run `node verify.mjs https://api.example.org https://tavoworkbench.web.app` with your actual API and frontend origins. This checks TLS, routing, CORS, signed-out protection, storage configuration and runner detection. A green health check alone does not verify an AI provider.

## Connect and verify

In GitHub Actions repository variables, set VITE_PREVIEW_WORKSPACE_API_ORIGIN for the PR build or VITE_WORKSPACE_API_ORIGIN for production. Enter only the HTTPS origin, without a trailing slash. Trigger a fresh build of the corresponding branch. Keep the variables empty until a working service exists. Confirm the preview hostname is authorized for Firebase Auth and reCAPTCHA. Never send credentials through chat.

Sign in on the preview, save a disposable project and reconnect Workspace. Save, reload and restore a checkpoint. Run a passing and failing Node test. Create an inbox, submit fictional feedback, sign in as its manager, review the record and verify sign-out. Confirm a second account cannot access the project. For linked models, connect and test only an authorized API account with available quota. Verify a real Mentor reply. Test GitHub and automated checks on a disposable repository before release. The hosted inbox is owner-only inside HeyTavo. It never publishes generated websites.

For rollback, clear the corresponding frontend origin and rebuild or restore the previous version. Stop the service, retain its encryption key and back up the data directory before replacing code. The local-only studio and the separate paid deployment scripts are not included in this package.
