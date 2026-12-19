# HeyTavo

HeyTavo is a full-stack developer mentoring workspace that helps builders turn an application idea into a structured software blueprint, implementation roadmap, technical guidance, security checks, testing guidance, and deployment preparation.

The application combines a React/Vite frontend, a Node/Express backend, Firebase Authentication and Firestore, and server-side Google Gemini integration. Privileged AI credentials remain on the server and are never intentionally shipped in the browser bundle.

## What HeyTavo solves

Beginners and fast-moving builders often know what they want to create but struggle to translate an idea into a practical architecture, data model, API plan, security model, test plan, and build sequence. HeyTavo keeps those decisions in one project-aware workspace and provides guidance tied to the active project instead of generic boilerplate.

## Key capabilities

- AI-assisted project blueprint generation with project-specific pages, frontend, backend, database, authentication, security, testing, and deployment guidance.
- Project-aware HeyTavo assistant with deterministic local fallback responses for supported assistant workflows when the model is unavailable.
- Guided build workspace with linked roadmap tasks and copyable implementation prompts.
- Dedicated planners for frontend, backend, database, authentication, pages, UI/UX, specifications, and architecture.
- Repository health/audit tooling, security controls, testing workflows, deployment guidance, error analysis, and project doctor views.
- Firebase Google Sign-In and owner-scoped Firestore persistence.
- A development dashboard with recent workspaces, roadmap progress, and recorded project activity.
- Contextual implementation guides and UI/UX references, account settings, and notifications.
- Responsive dark/light interface with accessibility and reduced-motion support.

## Workspace navigation

| Module | What it contains |
| --- | --- |
| Dashboard | Active project, recent workspaces, progress, and development activity |
| Workspaces | Saved projects, project overview, implementation guides, and browser-local draft files |
| Blueprints | Architecture, specifications, API and data contracts, authentication, UI/UX, and project tools |
| HeyTavo | Project-aware chat, prompt studio, and saved AI experiments |
| Roadmap | Milestones, development tasks, and testing |
| Deploy | Release planning, security checks, and repository health |

Start a new blueprint through **New Project**. Search and the account controls are available from the workspace header. The workspace navigation opens from a drawer on smaller screens. See the [product cleanup audit](docs/product-cleanup-audit.md) for feature decisions and compatibility details.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide React |
| Backend | Node.js 24, Express 4, TypeScript |
| AI | Google GenAI SDK (`@google/genai`) |
| Authentication | Firebase Authentication with Google provider |
| Database | Cloud Firestore |
| Server auth | Firebase Admin SDK |
| Build tooling | Vite, esbuild, tsx |
| Deployment target | Cloud Run with Firestore rules/indexes managed from this repository |

## Architecture overview

```text
Browser (React + Vite)
        |
        | Firebase Auth ID token
        v
Node / Express API
        |-- verifies Firebase identity and request limits
        |-- calls Gemini with server-only credentials
        |-- serves notification / repository audit endpoints
        v
Firebase Auth + Firestore + Google Gemini
```

The production Express server also serves the compiled frontend from `dist/`.

## Project structure

```text
src/                  React application, screens, Firebase client services and project logic
server/               Express API, Gemini integration, security and notification services
scripts/              Regression, notification and academy validation scripts
public/                Static browser assets
docs/                  Project documentation
reference-books/       Local learning references; large PDFs are intentionally ignored by Git
firestore.rules        Firestore authorization rules
firestore.indexes.json Firestore indexes
firebase.json          Firebase project configuration
vite.config.ts         Vite development/build configuration
```

## Local development

### Prerequisites

- Node.js 24.x
- npm
- A Firebase project if you want authentication/cloud persistence
- A Gemini API key if you want live AI blueprint generation

### Install

```bash
npm install
```

### Configure environment variables

Copy the example file and provide your own local values:

```bash
cp .env.example .env
```

Never commit `.env` or privileged credentials. See `.env.example` for the supported variable names.

### Start the development app

```bash
npm run dev
```

The Vite development server uses port `3000` and is configured to listen on the local network as well as localhost.

To run the backend directly during development:

```bash
npm run dev:server
```

## Validation and production build

```bash
npm run lint
npm test
npm run build
```

The production build creates the client bundle in `dist/` and bundles the Express server to generated `server.js`.

Run the production server with:

```bash
npm start
```

## Firebase setup

1. Enable Google as an Authentication provider.
2. Add the local and deployed application hostnames under Firebase Authentication → Settings → Authorized domains.
3. Create Cloud Firestore.
4. Configure the `VITE_FIREBASE_*` values from your Firebase Web App settings.
5. Deploy the included rules and indexes when appropriate:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

## Gemini / AI setup

Live Gemini calls are performed only by the backend. Configure one of the supported server variables:

```text
GEMINI_API_KEY
MENTOR_AI_API_KEY
```

Do not prefix a privileged model key with `VITE_`; Vite-prefixed variables are exposed to browser code.

## Security practices in this repository

- Server-only Gemini credentials.
- Firebase ID-token verification for trusted API workflows.
- Request rate limiting and bounded request bodies in backend handlers.
- Firestore Security Rules and indexes stored alongside the application.
- Security headers including CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and frame protection.
- Private/no-store API response handling where appropriate.
- Separate trusted secrets for administrative notification endpoints.
- Local secret files, generated builds, debug artifacts, logs, and large reference PDFs excluded through `.gitignore`.

For production deployment details, see [`DEPLOYMENT.md`](./DEPLOYMENT.md).

## Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run dev:server` | Start backend through `tsx` |
| `npm run lint` | TypeScript type-check (`tsc --noEmit`) |
| `npm test` | Run regression, notification and academy validation suites |
| `npm run build` | Build frontend and backend |
| `npm run start` | Run the generated production server |
| `npm run clean` | Remove generated production output |

## Deployment

The repository is structured for a full-stack Node deployment such as Google Cloud Run. Build-time Firebase browser variables and server-side secrets must be configured separately. Store production secrets in a managed secret store such as Google Secret Manager rather than committing them to the repository.

## Screenshots

Product screenshots can be added to a dedicated tracked documentation directory when they are ready for publication. Local `.debug/` screenshots are intentionally excluded from version control.

## Roadmap

Potential next steps include broader automated browser/e2e coverage, production observability, stronger release automation, and additional repository-level CI checks.

## Repository status

This repository is intended to remain private unless its owner explicitly chooses a different distribution model. No open-source license is included by default.

The production URL and transition steps are documented in the [HeyTavo hosting guide](docs/heytavo-domain.md).

## Contributors

HeyTavo is built by **Abhay Kumar** ([@Abhay9935](https://github.com/Abhay9935)), with help from **"Bhai"** — Abhay's Muse AI assistant (by Meta). Bhai contributes through pull requests under Abhay's direction, including SEO and Google indexing fixes, security hardening, and legal pages (Privacy Policy and Terms). Bhai is an AI assistant, not a separate GitHub account — the work lands here because Abhay reviews and approves it.
