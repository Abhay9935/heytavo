# Tavoworkbench workspace server

This optional server powers linked AI accounts and automated repository checks. On-device Mentor and the guided checklist run without it.

The site is [Tavoworkbench](https://tavoworkbench.web.app/?screen=landing). Its [Firebase project](https://console.firebase.google.com/project/devblueprint-ai-abk-1022/overview) retains the ID `devblueprint-ai-abk-1022`. The setup targets that project only. It leaves Hosting, Firebase rules, existing accounts and saved projects intact.

## Cloud Mentor only

For cloud answers using a user's own linked OpenAI or Anthropic account, open [Google Cloud Shell](https://console.cloud.google.com/cloudshell/editor?project=devblueprint-ai-abk-1022) with an account authorized for this project. Upload the latest `HeyTavo-Cloud-Setup.zip` and run the following commands.

```bash
unzip HeyTavo-Cloud-Setup.zip -d tavoworkbench-mentor
cd tavoworkbench-mentor
bash deploy-mentor.sh --deploy
```

This option deploys only the model connection and project Mentor routes. It has no GitHub OAuth or VM dependency. The Cloud Run service in us-central1 scales to zero when idle. Cloud Build, Artifact Registry, Secret Manager, Firestore, networking, requests and model usage can incur charges. Review [billing](https://console.cloud.google.com/billing/linkedaccount?project=devblueprint-ai-abk-1022) and regional requirements before deployment. Run `bash deploy-mentor.sh` without flags for a local check that makes no cloud changes.

An administrator needs permission to enable APIs and create dedicated build and runtime service accounts. The build identity receives Cloud Run Builder. The runtime receives Firestore read/write, Firebase Auth viewer and access to a single model encryption secret. It retains the existing encryption key if present. The endpoint accepts public HTTPS traffic, verifies Firebase identity before any model access and denies build and repository routes. Keep secrets out of chat. The script checks the live service using requests without login credentials or billable prompts. It stops if the service already exists.

After the checks pass, provide the printed HTTPS origin to the deployment operator. Follow steps 4 and 5 below for Hosting and model setup. Automated repository checks require the full service. To disable the Mentor service, clear the Hosting variable, rerun Hosting, and retire the dedicated Cloud Run service and unused build artifacts. Preserve the encryption secret.

## Full workspace with automated builds

Use a project administrator with access to enable APIs, attach or use billing, create service accounts, assign scoped roles, and provision Compute Engine, Cloud Run and Secret Manager. Keep secrets out of chat, Git and the Firebase frontend. Set a [budget alert](https://console.cloud.google.com/billing/budgets?project=devblueprint-ai-abk-1022) before provisioning. Alerts do not cap spending.

This setup uses one always-on e2-medium Debian VM with a 20 GB balanced disk and an external IPv4 address for outbound traffic in us-central1-a. It incurs charges when idle. Other costs can include Cloud Run, networking, Secret Manager, Firestore and model provider usage. Review regional and privacy requirements before using it for customer data. This is a single-host setup without failover. Use a dedicated Google Cloud project administrator to review the scripts and confirm that names and addresses are unused before first deployment.

## Install the packaged release

1. Download `HeyTavo-Cloud-Setup.zip` and open [Google Cloud Shell](https://console.cloud.google.com/cloudshell/editor?project=devblueprint-ai-abk-1022) as the owner. Upload the ZIP through the terminal menu.
2. Run the following commands. The first invocation verifies the package and describes the plan without creating resources.

```bash
unzip HeyTavo-Cloud-Setup.zip -d heytavo-cloud
cd heytavo-cloud
bash deploy.sh
```

3. Run `bash deploy.sh --provision` for the full service. If billing is inactive, [link the project to a billing account](https://console.cloud.google.com/billing/linkedaccount?project=devblueprint-ai-abk-1022), then rerun the command. The script prints the generated HTTPS callback. Set that exact callback when creating a [GitHub OAuth app](https://github.com/settings/applications/new). Supply its client ID and secret only at the hidden Cloud Shell prompts. The optional `--mentor-only` second argument skips GitHub integration. That choice requires a later server update to enable builds.
4. The script checks the live health route and an unauthenticated JSON response from the models route. After both pass, put the printed HTTPS origin, without a path or query, in [GitHub Actions variables](https://github.com/Abhay9935/heytavo/settings/variables/actions) under `VITE_WORKSPACE_API_ORIGIN`. Run [Deploy HeyTavo to Firebase Hosting](https://github.com/Abhay9935/heytavo/actions/workflows/firebase-hosting-merge.yml) on `main`. A successful run updates both Firebase sites.
5. Sign in on Tavoworkbench. Open Models, add your own provider key and select a model in Mentor. Use a disposable public GitHub repository and a test branch to verify a small change. Use `node --test` and a self-contained test. Only approve after reviewing the diff and passing checks. Inspect usage on the selected provider account.

## What gets installed

The public HTTPS service forwards traffic to the VM's private address. A dedicated VPC has subnets 10.86.0.0/28 and 10.86.1.0/26. Only the proxy subnet can reach the workspace port. The API checks Firebase tokens, project ownership and approved origins. Its service account has Firestore read/write access and Firebase Auth viewer rights. Protect that account and restrict VM administration. The service uses Docker to start isolated checks, so treat control of that service as administrator access to the dedicated VM. Checks run offline under gVisor with CPU, memory, time and process limits. The base image includes Node 24 and tar. Projects needing other offline dependencies require a trusted custom runner image. GitHub sessions expire on restart and after one hour. Only public GitHub repositories are enabled by default.

The script creates an encryption key in Secret Manager when missing. Preserve this key for as long as linked accounts exist. Replacing it makes saved keys unreadable. The bundle contains no project credentials. The API code and dependency lock are delivered through VM metadata and are readable by principals with VM metadata access.

## Verification and recovery

The packaged API passed local tests for missing authentication, CORS and route handling. The project tests included isolated gVisor checks. Google Cloud provisioning, actual user credentials and paid model calls were not exercised in this environment. A successful local check alone cannot verify a cloud deployment.

If provisioning stops, inspect the resources already created before restarting. The script refuses to replace an existing VM. Review the VM startup output from the Google Cloud console. Keep the website variable unset until the API works. To roll back the website, clear the variable and rerun Hosting. This leaves the backend running. To stop ongoing charges, retire the dedicated Cloud Run service, VM, disk, networking and unused secrets through Cloud Console after checking data retention needs. Keep the encryption key backed up securely. Do not remove the Firebase project.

## Rebuild the setup ZIP from this repository

From the repository root, use Node 24 and a clean dependency installation. Run `bash infra/workspace/package.sh`. It bundles only the workspace routes, starts a local server with a dummy project and temporary in-memory key, checks route handling, and prints the output folder. Inspect the generated package and its checksum file before uploading. The packaging command itself makes no changes to a cloud account.
