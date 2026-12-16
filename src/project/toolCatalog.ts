import type {
  MarketTool,
  ProjectRequirements,
  ToolCategory,
  ToolDecision,
  ToolSelections,
} from "../types/projectRequirements";
const t = (
  id: string,
  name: string,
  provider: string,
  category: ToolCategory,
  difficulty: MarketTool["difficulty"],
  cost: MarketTool["cost"],
  capabilities: string[],
  responsibility: string,
  limitation: string,
  website: string,
): MarketTool => ({
  id,
  name,
  provider,
  category,
  difficulty,
  cost,
  capabilities,
  responsibility,
  limitation,
  website,
});
export const marketTools: MarketTool[] = [
  t(
    "expo",
    "React Native + Expo",
    "Expo / Open source",
    "frontend",
    "intermediate",
    "Free tier",
    ["mobile", "react", "native"],
    "Native mobile screens with shared React concepts",
    "Native permissions, app-store review and device testing require extra work.",
    "https://expo.dev/",
  ),
  t(
    "flutter",
    "Flutter",
    "Open source",
    "frontend",
    "intermediate",
    "Free tier",
    ["mobile", "native", "desktop"],
    "Cross-platform interfaces using Dart",
    "Requires Dart skills and platform-specific release testing.",
    "https://flutter.dev/",
  ),
  t(
    "tauri",
    "Tauri + React",
    "Open source",
    "frontend",
    "advanced",
    "Free tier",
    ["desktop", "react", "control"],
    "Desktop apps with a web interface and a narrow native boundary",
    "Requires native toolchains, signed updates and careful command permissions.",
    "https://tauri.app/",
  ),

  t(
    "sketch",
    "Sketch",
    "Sketch",
    "design",
    "intermediate",
    "Paid",
    ["design-system", "prototype", "macos"],
    "Native macOS interface and component design",
    "Requires macOS for editing; validate collaboration and handoff needs.",
    "https://www.sketch.com/",
  ),
  t(
    "testing-library",
    "Testing Library + Playwright",
    "Open source",
    "testing",
    "intermediate",
    "Free tier",
    ["browser", "accessibility", "unit"],
    "User-centered component assertions and complete browser journeys",
    "Configure a test runner and real integration fixtures separately.",
    "https://testing-library.com/",
  ),
  t(
    "grafana",
    "Grafana Cloud",
    "Grafana Labs",
    "monitoring",
    "intermediate",
    "Free tier",
    ["traces", "metrics", "logs"],
    "Correlate application telemetry with alerts and dashboards",
    "Instrumentation, data retention and alert tuning still need ownership.",
    "https://grafana.com/products/cloud/",
  ),
  t(
    "matomo",
    "Matomo",
    "Matomo",
    "analytics",
    "intermediate",
    "Depends",
    ["privacy", "open-source", "control"],
    "Privacy-oriented website and product analytics",
    "Self-hosting needs upgrades, backups and consent configuration.",
    "https://matomo.org/",
  ),
  t(
    "plane",
    "Plane",
    "Plane",
    "management",
    "intermediate",
    "Free tier",
    ["open-source", "team", "tasks"],
    "Issue and cycle planning with self-hosting options",
    "Self-hosting adds operational work; verify hosted plan coverage.",
    "https://plane.so/",
  ),

  t(
    "figma",
    "Figma",
    "Figma",
    "design",
    "beginner",
    "Free tier",
    ["collaboration", "prototype", "design-system"],
    "Shared interface design and component systems",
    "Advanced collaboration and design features depend on the plan.",
    "https://www.figma.com/",
  ),
  t(
    "penpot",
    "Penpot",
    "Penpot",
    "design",
    "intermediate",
    "Free tier",
    ["open-source", "privacy", "design-system"],
    "Open design systems with self-hosting options",
    "Self-hosting adds maintenance and infrastructure work.",
    "https://penpot.app/",
  ),
  t(
    "framer",
    "Framer",
    "Framer",
    "prototyping",
    "beginner",
    "Free tier",
    ["content", "static", "visual"],
    "Visual marketing-site prototyping",
    "Complex authenticated application logic needs separate implementation.",
    "https://www.framer.com/",
  ),
  t(
    "framer-design",
    "Framer",
    "Framer",
    "design",
    "beginner",
    "Free tier",
    ["content", "static", "visual"],
    "Design and publish a content-led responsive website",
    "Complex authenticated workflows need separate trusted services and a reviewed code handoff.",
    "https://www.framer.com/",
  ),
  t(
    "v0",
    "v0",
    "Vercel",
    "prototyping",
    "beginner",
    "Usage-based",
    ["react", "prototype"],
    "Explore React interface variations",
    "Generated interfaces still need real data, authorization and tests.",
    "https://v0.app/",
  ),
  t(
    "lovable",
    "Lovable",
    "Lovable",
    "prototyping",
    "beginner",
    "Usage-based",
    ["prototype", "web", "managed"],
    "Explore an interactive web product from a brief",
    "Review generated data policies and code before connecting production accounts.",
    "https://lovable.dev/",
  ),
  t(
    "bolt",
    "Bolt",
    "StackBlitz",
    "prototyping",
    "beginner",
    "Usage-based",
    ["prototype", "web", "react"],
    "Prototype web interfaces and interactions in a browser workspace",
    "Generated dependencies and server behavior still need repository review and tests.",
    "https://bolt.new/",
  ),
  t(
    "uizard",
    "Uizard",
    "Uizard",
    "prototyping",
    "beginner",
    "Depends",
    ["wireframe", "mobile", "prototype"],
    "Explore wireframes and clickable screen concepts",
    "Confirm current export and AI feature availability; prototypes are not production code.",
    "https://uizard.io/",
  ),
  t(
    "relume",
    "Relume",
    "Relume",
    "prototyping",
    "beginner",
    "Depends",
    ["content", "static", "wireframe"],
    "Plan website sitemaps and content-led wireframes",
    "Complex application state and permissions need a separate implementation.",
    "https://www.relume.io/",
  ),
  t(
    "windsurf",
    "Windsurf",
    "Windsurf",
    "coding",
    "intermediate",
    "Depends",
    ["repository", "editor", "implementation"],
    "Implement and iterate across an existing codebase",
    "Review agent permissions, generated changes and test results.",
    "https://windsurf.com/",
  ),
  t(
    "protopie",
    "ProtoPie",
    "Studio XID",
    "prototyping",
    "intermediate",
    "Paid",
    ["prototype", "interaction"],
    "Detailed interaction prototypes",
    "A prototype is not a production codebase.",
    "https://www.protopie.io/",
  ),
  t(
    "vite",
    "React + Vite",
    "Open source",
    "frontend",
    "beginner",
    "Free tier",
    ["react", "dashboard", "client", "simple"],
    "Interactive client applications with explicit service boundaries",
    "SEO-heavy content or server rendering needs additional architecture.",
    "https://vite.dev/",
  ),
  t(
    "nextjs",
    "Next.js",
    "Open source",
    "frontend",
    "intermediate",
    "Free tier",
    ["react", "ssr", "saas", "commerce", "relational"],
    "Server-rendered React applications and server routes",
    "Server/client boundaries and deployment runtimes need care.",
    "https://nextjs.org/",
  ),
  t(
    "astro",
    "Astro",
    "Open source",
    "frontend",
    "beginner",
    "Free tier",
    ["content", "static", "portfolio", "simple"],
    "Fast content-led and portfolio websites",
    "Highly interactive workspaces need islands or a client framework.",
    "https://astro.build/",
  ),
  t(
    "sveltekit",
    "SvelteKit",
    "Open source",
    "frontend",
    "advanced",
    "Free tier",
    ["ssr", "custom", "privacy"],
    "Custom reactive full-stack applications",
    "The team must be comfortable with its component ecosystem.",
    "https://svelte.dev/",
  ),
  t(
    "express",
    "Node.js + Express",
    "Open source",
    "backend",
    "intermediate",
    "Depends",
    ["custom", "api", "commerce", "control"],
    "Explicit API contracts and domain services",
    "You operate validation, deployment, observability and scaling.",
    "https://expressjs.com/",
  ),
  t(
    "fastapi",
    "FastAPI",
    "Open source",
    "backend",
    "intermediate",
    "Depends",
    ["python", "ai", "research", "api"],
    "Typed Python APIs and AI/data integrations",
    "A separate Python runtime adds deployment and operations work.",
    "https://fastapi.tiangolo.com/",
  ),
  t(
    "supabase-edge",
    "Supabase Edge Functions",
    "Supabase",
    "backend",
    "beginner",
    "Usage-based",
    ["managed", "relational", "saas"],
    "Managed functions close to PostgreSQL and auth",
    "Runtime constraints and vendor integration must fit the workload.",
    "https://supabase.com/docs/guides/functions",
  ),
  t(
    "firebase-functions",
    "Firebase Functions",
    "Google",
    "backend",
    "beginner",
    "Usage-based",
    ["managed", "document", "realtime"],
    "Managed event-driven and Firebase-connected operations",
    "Billing, cold starts and provider coupling need review.",
    "https://firebase.google.com/docs/functions",
  ),
  t(
    "workers",
    "Cloudflare Workers",
    "Cloudflare",
    "backend",
    "intermediate",
    "Usage-based",
    ["edge", "simple", "api"],
    "Small low-latency edge APIs",
    "CPU/runtime limits and library compatibility affect design.",
    "https://developers.cloudflare.com/workers/",
  ),
  t(
    "supabase",
    "Supabase PostgreSQL",
    "Supabase",
    "database",
    "beginner",
    "Free tier",
    ["relational", "managed", "realtime", "auth", "saas", "commerce"],
    "Relational records, row-level access and managed APIs",
    "Design RLS and migrations; managed services do not remove authorization work.",
    "https://supabase.com/",
  ),
  t(
    "neon",
    "Neon PostgreSQL",
    "Neon",
    "database",
    "intermediate",
    "Usage-based",
    ["relational", "serverless", "control", "research"],
    "PostgreSQL with serverless-oriented operations",
    "Authentication, storage and realtime may need separate services.",
    "https://neon.com/",
  ),
  t(
    "firestore",
    "Firestore",
    "Google",
    "database",
    "beginner",
    "Usage-based",
    ["document", "managed", "realtime", "offline"],
    "Document-oriented data with realtime listeners",
    "Joins, query indexes and read costs need deliberate modeling.",
    "https://firebase.google.com/docs/firestore",
  ),
  t(
    "mongodb",
    "MongoDB Atlas",
    "MongoDB",
    "database",
    "intermediate",
    "Free tier",
    ["document", "flexible", "custom"],
    "Flexible nested document records",
    "Cross-record invariants and access rules remain application responsibilities.",
    "https://www.mongodb.com/atlas",
  ),
  t(
    "d1",
    "Cloudflare D1",
    "Cloudflare",
    "database",
    "intermediate",
    "Usage-based",
    ["relational", "simple", "edge"],
    "Small SQL-backed edge applications",
    "Check database limits and regional behavior before scaling.",
    "https://developers.cloudflare.com/d1/",
  ),
  t(
    "clerk",
    "Clerk",
    "Clerk",
    "authentication",
    "beginner",
    "Free tier",
    ["managed", "ui", "organizations", "saas"],
    "Hosted sign-in components and organization-aware identity",
    "Plan limits and provider-specific flows need evaluation.",
    "https://clerk.com/",
  ),
  t(
    "auth0",
    "Auth0",
    "Okta",
    "authentication",
    "intermediate",
    "Depends",
    ["enterprise", "sso", "managed"],
    "Enterprise identity federation and policy",
    "Advanced identity features add configuration and cost.",
    "https://auth0.com/",
  ),
  t(
    "supabase-auth",
    "Supabase Auth",
    "Supabase",
    "authentication",
    "beginner",
    "Free tier",
    ["managed", "relational", "integrated"],
    "Identity integrated with PostgreSQL access policies",
    "Correct row-level security is still required.",
    "https://supabase.com/auth",
  ),
  t(
    "firebase-auth",
    "Firebase Auth",
    "Google",
    "authentication",
    "beginner",
    "Usage-based",
    ["managed", "document", "mobile"],
    "Managed identity for web/mobile and Firebase data",
    "Review provider limits, authorized domains and App Check separately.",
    "https://firebase.google.com/docs/auth",
  ),
  t(
    "better-auth",
    "Better Auth",
    "Open source",
    "authentication",
    "advanced",
    "Depends",
    ["control", "privacy", "custom"],
    "Application-owned authentication with extensibility",
    "The team owns session configuration, deployment and security review.",
    "https://www.better-auth.com/",
  ),
  t(
    "openai",
    "OpenAI API",
    "OpenAI",
    "ai",
    "intermediate",
    "Usage-based",
    ["structured", "assistant", "automation", "tools"],
    "Structured generation, assistants and tool workflows",
    "Evaluate output quality, usage, retention and provider limits on your own data.",
    "https://platform.openai.com/docs/",
  ),
  t(
    "anthropic",
    "Anthropic API",
    "Anthropic",
    "ai",
    "intermediate",
    "Usage-based",
    ["documents", "research", "reasoning", "coding"],
    "Document reasoning and context-rich assistance",
    "Verify model context, pricing and output behavior with representative examples.",
    "https://docs.anthropic.com/",
  ),
  t(
    "gemini",
    "Google AI API",
    "Google",
    "ai",
    "beginner",
    "Usage-based",
    ["multimodal", "images", "long-context", "managed"],
    "Multimodal understanding and long-context applications",
    "Quotas, safety behavior and model availability require validation.",
    "https://ai.google.dev/",
  ),
  t(
    "bedrock",
    "Amazon Bedrock",
    "Amazon",
    "ai",
    "advanced",
    "Usage-based",
    ["enterprise", "aws", "privacy"],
    "Managed model choices within AWS governance",
    "Model access, regions and IAM need setup.",
    "https://aws.amazon.com/bedrock/",
  ),
  t(
    "azure-ai",
    "Azure AI Foundry",
    "Microsoft",
    "ai",
    "advanced",
    "Usage-based",
    ["enterprise", "azure", "privacy"],
    "Governed model deployment within Azure",
    "Regional availability and deployment quotas require planning.",
    "https://ai.azure.com/",
  ),
  t(
    "ollama",
    "Ollama",
    "Open source",
    "ai",
    "advanced",
    "Depends",
    ["privacy", "local", "open-source"],
    "Run supported models on controlled hardware",
    "Quality, memory and throughput depend on model and hardware.",
    "https://ollama.com/",
  ),
  t(
    "pgvector",
    "PostgreSQL + pgvector",
    "Open source",
    "vector",
    "intermediate",
    "Depends",
    ["relational", "integrated", "privacy"],
    "Keep embeddings close to authorized relational records",
    "Tune indexes, access filtering and retrieval quality.",
    "https://github.com/pgvector/pgvector",
  ),
  t(
    "pinecone",
    "Pinecone",
    "Pinecone",
    "vector",
    "intermediate",
    "Usage-based",
    ["managed", "scale"],
    "Managed vector retrieval",
    "Metadata filtering, retention and cost need validation.",
    "https://www.pinecone.io/",
  ),
  t(
    "qdrant",
    "Qdrant",
    "Qdrant",
    "vector",
    "advanced",
    "Depends",
    ["open-source", "privacy", "control"],
    "Controlled vector search with metadata filters",
    "Self-managed deployments need operations and backups.",
    "https://qdrant.tech/",
  ),
  t(
    "r2",
    "Cloudflare R2",
    "Cloudflare",
    "storage",
    "intermediate",
    "Usage-based",
    ["edge", "files"],
    "Object storage for uploaded assets",
    "Use signed access, type/size limits and lifecycle policies.",
    "https://developers.cloudflare.com/r2/",
  ),
  t(
    "supabase-storage",
    "Supabase Storage",
    "Supabase",
    "storage",
    "beginner",
    "Free tier",
    ["integrated", "relational", "managed"],
    "Files protected by PostgreSQL-linked access policies",
    "Bucket policies and signed links need independent verification.",
    "https://supabase.com/storage",
  ),
  t(
    "s3",
    "Amazon S3",
    "Amazon",
    "storage",
    "intermediate",
    "Usage-based",
    ["enterprise", "scale", "aws"],
    "Durable object storage with granular IAM",
    "Bucket permissions, regions and lifecycle settings require care.",
    "https://aws.amazon.com/s3/",
  ),
  t(
    "firebase-storage",
    "Cloud Storage for Firebase",
    "Google",
    "storage",
    "beginner",
    "Usage-based",
    ["document", "managed", "mobile"],
    "Firebase-linked uploads with access rules",
    "Validate content and access rules; plan storage billing.",
    "https://firebase.google.com/docs/storage",
  ),
  t(
    "stripe",
    "Stripe",
    "Stripe",
    "payments",
    "intermediate",
    "Usage-based",
    ["subscriptions", "commerce", "managed"],
    "Checkout, subscriptions and verified payment events",
    "Country support, fees and webhook idempotency need review.",
    "https://stripe.com/",
  ),
  t(
    "paddle",
    "Paddle",
    "Paddle",
    "payments",
    "intermediate",
    "Usage-based",
    ["saas", "subscriptions", "merchant-of-record"],
    "Merchant-of-record SaaS billing",
    "Verify product eligibility, country support and commercial terms.",
    "https://www.paddle.com/",
  ),
  t(
    "razorpay",
    "Razorpay",
    "Razorpay",
    "payments",
    "intermediate",
    "Usage-based",
    ["commerce", "regional"],
    "Regional checkout and subscription options",
    "Payment methods and business eligibility depend on region.",
    "https://razorpay.com/",
  ),
  t(
    "resend",
    "Resend",
    "Resend",
    "email",
    "beginner",
    "Free tier",
    ["managed", "developer"],
    "Transactional product email",
    "Configure sending-domain authentication and user preferences.",
    "https://resend.com/",
  ),
  t(
    "postmark",
    "Postmark",
    "ActiveCampaign",
    "email",
    "intermediate",
    "Paid",
    ["transactional", "managed"],
    "Transactional delivery with operational controls",
    "Verify current plans, retention and sending policies.",
    "https://postmarkapp.com/",
  ),
  t(
    "ses",
    "Amazon SES",
    "Amazon",
    "email",
    "advanced",
    "Usage-based",
    ["aws", "scale"],
    "AWS-integrated transactional delivery",
    "Sandbox removal, reputation and identity configuration take work.",
    "https://aws.amazon.com/ses/",
  ),
  t(
    "onesignal",
    "OneSignal",
    "OneSignal",
    "notifications",
    "beginner",
    "Free tier",
    ["push", "managed"],
    "Opt-in push notifications across devices",
    "Consent, platform setup and delivery limits still apply.",
    "https://onesignal.com/",
  ),
  t(
    "novu",
    "Novu",
    "Novu",
    "notifications",
    "intermediate",
    "Free tier",
    ["open-source", "workflow"],
    "Notification workflows and preferences",
    "Delivery still depends on configured channel providers.",
    "https://novu.co/",
  ),
  t(
    "fcm",
    "Firebase Cloud Messaging",
    "Google",
    "notifications",
    "intermediate",
    "Free tier",
    ["push", "mobile"],
    "Device push delivery for supported clients",
    "It is a delivery transport, not a full preference/inbox system.",
    "https://firebase.google.com/docs/cloud-messaging",
  ),
  t(
    "posthog",
    "PostHog",
    "PostHog",
    "analytics",
    "beginner",
    "Free tier",
    ["events", "product", "open-source"],
    "Product-event analysis and funnels",
    "Consent and event hygiene matter more than collecting everything.",
    "https://posthog.com/",
  ),
  t(
    "plausible",
    "Plausible",
    "Plausible",
    "analytics",
    "beginner",
    "Paid",
    ["privacy", "content", "simple"],
    "Small privacy-conscious website analytics",
    "Deep product funnels need a different event model.",
    "https://plausible.io/",
  ),
  t(
    "sentry",
    "Sentry",
    "Sentry",
    "monitoring",
    "beginner",
    "Free tier",
    ["errors", "traces"],
    "Client/server error monitoring with release context",
    "Redact private payloads and tune sampling and alerts.",
    "https://sentry.io/",
  ),
  t(
    "opentelemetry",
    "OpenTelemetry",
    "CNCF",
    "monitoring",
    "advanced",
    "Depends",
    ["open-source", "control", "enterprise"],
    "Vendor-neutral traces, metrics and logs",
    "You still need storage, visualization and operational ownership.",
    "https://opentelemetry.io/",
  ),
  t(
    "playwright",
    "Playwright + Vitest",
    "Open source",
    "testing",
    "intermediate",
    "Free tier",
    ["browser", "unit", "react", "e2e"],
    "Browser journeys and fast unit/component tests",
    "Mocks do not replace real integration and authorization checks.",
    "https://playwright.dev/",
  ),
  t(
    "cypress",
    "Cypress + Vitest",
    "Open source",
    "testing",
    "beginner",
    "Free tier",
    ["browser", "unit", "ui"],
    "Interactive browser and component testing",
    "Review browser support and CI/cloud-service needs.",
    "https://www.cypress.io/",
  ),
  t(
    "codeql",
    "CodeQL + Dependabot",
    "GitHub",
    "security",
    "intermediate",
    "Depends",
    ["static", "dependencies", "github"],
    "Code analysis and dependency update workflows",
    "Static analysis does not prove authorization or business correctness.",
    "https://codeql.github.com/",
  ),
  t(
    "semgrep",
    "Semgrep + OWASP ZAP",
    "Semgrep / OWASP",
    "security",
    "intermediate",
    "Free tier",
    ["static", "dynamic", "api"],
    "Combine code rules with dynamic application checks",
    "Tune rules and test against authorized environments only.",
    "https://semgrep.dev/",
  ),
  t(
    "snyk",
    "Snyk",
    "Snyk",
    "security",
    "beginner",
    "Free tier",
    ["dependencies", "containers"],
    "Dependency and container vulnerability workflows",
    "Validate findings and current plan coverage.",
    "https://snyk.io/",
  ),
  t(
    "vercel",
    "Vercel",
    "Vercel",
    "deployment",
    "beginner",
    "Usage-based",
    ["nextjs", "ssr", "static", "managed"],
    "Managed frontend and server-route releases",
    "Check usage costs, runtime limits and portability.",
    "https://vercel.com/",
  ),
  t(
    "cloudflare-pages",
    "Cloudflare Pages / Workers",
    "Cloudflare",
    "deployment",
    "intermediate",
    "Free tier",
    ["static", "edge", "simple"],
    "Static and edge application releases",
    "Confirm framework adapters and runtime compatibility.",
    "https://pages.cloudflare.com/",
  ),
  t(
    "netlify",
    "Netlify",
    "Netlify",
    "deployment",
    "beginner",
    "Free tier",
    ["static", "content", "managed"],
    "Content sites with preview and function workflows",
    "Backend and build limits affect the architecture.",
    "https://www.netlify.com/",
  ),
  t(
    "render",
    "Render",
    "Render",
    "deployment",
    "beginner",
    "Usage-based",
    ["python", "containers", "api"],
    "Managed long-running APIs and services",
    "Plan service availability, regions and database hosting separately.",
    "https://render.com/",
  ),
  t(
    "railway",
    "Railway",
    "Railway",
    "deployment",
    "intermediate",
    "Usage-based",
    ["containers", "custom", "api"],
    "Connected application services and managed data",
    "Usage costs and service configuration need review.",
    "https://railway.com/",
  ),
  t(
    "firebase-hosting",
    "Firebase Hosting / App Hosting",
    "Google",
    "deployment",
    "beginner",
    "Usage-based",
    ["document", "managed", "static"],
    "Firebase-connected application releases",
    "Distinguish static Hosting, SSR hosting and trusted server workloads.",
    "https://firebase.google.com/docs/hosting",
  ),
  t(
    "aws",
    "AWS managed services",
    "Amazon",
    "deployment",
    "advanced",
    "Usage-based",
    ["enterprise", "aws", "control"],
    "Custom application infrastructure with granular controls",
    "The team owns more IAM, networking, cost and operations work.",
    "https://aws.amazon.com/",
  ),
  t(
    "cloud-run",
    "Google Cloud Run",
    "Google",
    "deployment",
    "intermediate",
    "Usage-based",
    ["containers", "python", "api"],
    "Containerized APIs and web services",
    "Build, identity, scaling and secrets remain separate concerns.",
    "https://cloud.google.com/run",
  ),
  t(
    "github-projects",
    "GitHub Projects",
    "GitHub",
    "management",
    "beginner",
    "Free tier",
    ["github", "tasks"],
    "Issues, planning and pull-request-linked work",
    "A board does not provide implementation or verification evidence by itself.",
    "https://github.com/features/issues",
  ),
  t(
    "linear",
    "Linear",
    "Linear",
    "management",
    "beginner",
    "Free tier",
    ["team", "saas"],
    "Focused team issue and release planning",
    "It is separate from your code and deployment system.",
    "https://linear.app/",
  ),
  t(
    "codex",
    "Codex",
    "OpenAI",
    "coding",
    "intermediate",
    "Depends",
    ["repository", "agent", "implementation", "tests"],
    "Repository-aware implementation, debugging and verification",
    "Provide clear scope and review code and test evidence.",
    "https://openai.com/codex/",
  ),
  t(
    "cursor",
    "Cursor",
    "Cursor",
    "coding",
    "beginner",
    "Depends",
    ["repository", "editor", "ui"],
    "Editor-based implementation and iteration",
    "Agent output needs code review and execution checks.",
    "https://cursor.com/",
  ),
  t(
    "claude-code",
    "Claude Code",
    "Anthropic",
    "coding",
    "advanced",
    "Usage-based",
    ["repository", "terminal", "reasoning"],
    "Terminal-oriented codebase investigation and changes",
    "Tool permissions, context and verification require care.",
    "https://docs.anthropic.com/en/docs/claude-code",
  ),
  t(
    "copilot",
    "GitHub Copilot",
    "GitHub",
    "coding",
    "beginner",
    "Depends",
    ["editor", "github", "completion"],
    "IDE assistance and code-review workflows",
    "Plan entitlements and supported features vary.",
    "https://github.com/features/copilot",
  ),
  t(
    "gemini-code",
    "Google coding assistant",
    "Google",
    "coding",
    "beginner",
    "Depends",
    ["editor", "managed"],
    "IDE coding help within supported environments",
    "Review account limits and repository context support.",
    "https://codeassist.google/",
  ),
];
export const categoryLabels: Record<ToolCategory, string> = {
  design: "UI/UX design",
  prototyping: "Prototyping",
  frontend: "Frontend",
  backend: "Backend",
  database: "Database",
  authentication: "Authentication",
  ai: "AI / LLM",
  vector: "Retrieval / vector search",
  storage: "File storage",
  payments: "Payments",
  email: "Transactional email",
  notifications: "Notifications",
  analytics: "Analytics",
  monitoring: "Monitoring",
  testing: "Testing",
  security: "Security",
  deployment: "Deployment",
  management: "Project management",
  coding: "Coding assistant",
};
export function relevantCategories(r: ProjectRequirements): ToolCategory[] {
  const persistent = r.dataRequirements.length > 0;
  const categories: ToolCategory[] = ["design", "frontend"];
  if (!/api_backend|api.only/i.test(r.platform.kind))
    categories.push("prototyping");
  if (persistent || r.aiRequirements.length || r.payments.online)
    categories.push("backend");
  if (persistent) categories.push("database");
  if (r.authentication.required) categories.push("authentication");
  if (r.aiRequirements.length) categories.push("ai");
  if (
    r.aiRequirements.some((a) =>
      /rag|retriev|search|citations/i.test(
        a.capability + " " + a.context.join(" "),
      ),
    )
  )
    categories.push("vector");
  if (r.uploads.enabled) categories.push("storage");
  if (r.payments.online) categories.push("payments");
  if (r.notifications.enabled) {
    categories.push("notifications");
    if (r.notifications.triggers.some((s) => /email/i.test(s)))
      categories.push("email");
  }
  if (/startup|production|business|enterprise/i.test(r.projectContext))
    categories.push("analytics", "monitoring");
  categories.push("testing", "security", "deployment", "coding");
  if (r.userRoles.length > 1 || /team/i.test(r.technicalConstraints.join(" ")))
    categories.push("management");
  return [...new Set(categories)];
}
function score(
  tool: MarketTool,
  r: ProjectRequirements,
  selections: ToolSelections,
) {
  let value = 20;
  const c = tool.capabilities,
    has = (tag: string) => c.includes(tag);
  const skill =
    r.userSkillLevel === "beginner"
      ? 0
      : r.userSkillLevel === "intermediate"
        ? 1
        : 2;
  const difficulty =
    tool.difficulty === "beginner"
      ? 0
      : tool.difficulty === "intermediate"
        ? 1
        : 2;
  value +=
    skill === 0
      ? difficulty === 0
        ? 20
        : difficulty === 1
          ? 8
          : -8
      : difficulty <= skill
        ? 10
        : 0;
  if (r.budget === "free-first")
    value += tool.cost === "Free tier" ? 14 : tool.cost === "Paid" ? -12 : 0;
  const relational =
    ["commerce", "delivery", "management", "enterprise"].includes(r.domain) ||
    r.userRoles.length > 1;
  if (relational && has("relational")) value += 24;
  if (["portfolio"].includes(r.domain) && has("static")) value += 24;
  if (r.domain === "portfolio" && has("content")) value += 20;
  if (r.domain === "research" && has("research")) value += 24;
  if (r.domain === "education" && has("assistant")) value += 16;
  if (
    r.aiRequirements.some((a) =>
      /document|note|research/i.test(a.context.join(" ")),
    ) &&
    has("documents")
  )
    value += 20;
  if (
    r.aiRequirements.some((a) => /image|vision|photo/i.test(a.capability)) &&
    has("multimodal")
  )
    value += 25;
  if (
    r.aiRequirements.some((a) =>
      /structured|automat|tool/i.test(a.capability),
    ) &&
    has("structured")
  )
    value += 18;
  if (r.realtimeRequirements.length && has("realtime")) value += 25;
  if (r.platform.mobilePriority && has("mobile")) value += 12;
  if (r.domain === "enterprise" && has("enterprise")) value += 28;
  if (r.domain === "management" && has("saas")) value += 16;
  if (r.domain === "commerce" && has("commerce")) value += 16;
  if (
    tool.category === "frontend" &&
    /mobile|android|ios/i.test(r.platform.kind) &&
    has("native")
  )
    value += 65;
  if (
    tool.category === "frontend" &&
    /desktop/i.test(r.platform.kind) &&
    has("desktop")
  )
    value += 75;
  const constraints = r.technicalConstraints.join(" ").toLowerCase();
  if (
    /privacy|local.only|self.host|open.source/.test(constraints) &&
    has("privacy")
  )
    value += 38;
  if (/aws/.test(constraints) && has("aws")) value += 30;
  if (/azure/.test(constraints) && has("azure")) value += 30;
  if (/python/.test(constraints) && has("python")) value += 30;
  if (
    /firebase/.test(constraints) &&
    tool.provider === "Google" &&
    has("document")
  )
    value += 30;
  if (/supabase/.test(constraints) && tool.provider === "Supabase") value += 30;
  if (
    constraints.includes(tool.name.toLowerCase()) ||
    new RegExp(`\\b${tool.id}\\b`).test(constraints)
  )
    value += 65;
  if (
    tool.category === "ai" &&
    /assistant|explain|quiz|feedback/i.test(
      r.aiRequirements.map((a) => a.capability).join(" "),
    ) &&
    has("assistant")
  )
    value += 22;
  if (
    tool.category === "frontend" &&
    ["management", "collaboration", "education"].includes(r.domain) &&
    has("dashboard")
  )
    value += 20;
  // An explicit provider request outranks the general fit score. A later user
  // selection still takes precedence in recommendTools.
  const explicitAI = `${r.idea} ${r.aiRequirements.map((a) => a.capability).join(" ")}`;
  if (
    tool.category === "ai" &&
    new RegExp(
      `(?:with|use|using|via|powered by)\\s+(?:the\\s+)?${tool.id === "anthropic" ? "(?:Claude|Anthropic)" : tool.id === "openai" ? "(?:OpenAI|GPT)" : tool.id === "gemini" ? "(?:gemini|Ta[bv]o AI|Google AI)" : tool.id}`,
      "i",
    ).test(explicitAI)
  )
    value += 100;
  if (
    tool.category === "design" &&
    r.domain === "portfolio" &&
    tool.id === "framer-design"
  )
    value += 36;
  if (
    tool.category === "design" &&
    r.domain !== "portfolio" &&
    tool.id === "figma"
  )
    value += 16;
  if (tool.category === "prototyping") {
    if (
      ["vite", "nextjs"].includes(selections.frontend || "") &&
      tool.id === "v0"
    )
      value += 35;
    if (selections.frontend === "astro" && tool.id === "relume") value += 35;
    if (/mobile|android|ios/i.test(r.platform.kind) && tool.id === "uizard")
      value += 40;
  }
  if (
    tool.category === "coding" &&
    r.userSkillLevel === "advanced" &&
    tool.id === "claude-code"
  )
    value += 32;
  if (
    tool.category === "authentication" &&
    /\bsso\b|saml|identity federation/i.test(constraints) &&
    tool.id === "auth0"
  )
    value += 80;
  const selectedDatabase = selections.database;
  if (
    tool.category === "storage" &&
    !["supabase", "firestore"].includes(selectedDatabase || "") &&
    tool.id === "r2"
  )
    value += 65;
  if (
    tool.category === "backend" &&
    ["neon", "mongodb"].includes(selectedDatabase || "") &&
    tool.id === "express"
  )
    value += 25;
  if (selectedDatabase === "supabase" && tool.id === "supabase-auth")
    value += 45;
  if (
    selectedDatabase === "firestore" &&
    [
      "firebase-auth",
      "firebase-functions",
      "firebase-storage",
      "firebase-hosting",
    ].includes(tool.id)
  )
    value += 45;
  if (
    selectedDatabase === "supabase" &&
    ["supabase-edge", "supabase-storage"].includes(tool.id)
  )
    value += 28;
  if (selections.frontend === "nextjs" && tool.id === "vercel") value += 30;
  if (
    selections.frontend === "astro" &&
    ["netlify", "cloudflare-pages"].includes(tool.id)
  )
    value += 20;
  if (
    selections.backend === "express" &&
    ["render", "railway"].includes(tool.id)
  )
    value += 28;
  if (
    selections.backend === "fastapi" &&
    ["render", "cloud-run"].includes(tool.id)
  )
    value += 28;
  if (
    tool.category === "coding" &&
    r.userSkillLevel === "beginner" &&
    tool.id === "cursor"
  )
    value += 15;
  if (
    tool.category === "coding" &&
    r.userSkillLevel !== "beginner" &&
    tool.id === "codex"
  )
    value += 15;
  if (r.userSkillLevel === "advanced" && has("control")) value += 8;
  if (r.userSkillLevel === "beginner" && has("managed")) value += 8;
  return value;
}
export function recommendTools(
  r: ProjectRequirements,
  selected: ToolSelections = {},
): ToolDecision[] {
  const selections = { ...selected };
  const dependencyOrder: ToolCategory[] = [
    "frontend",
    "database",
    "backend",
    "authentication",
    "ai",
    "vector",
    "storage",
    "deployment",
  ];
  const order = relevantCategories(r).sort(
    (a, b) =>
      (dependencyOrder.includes(a) ? dependencyOrder.indexOf(a) : 100) -
      (dependencyOrder.includes(b) ? dependencyOrder.indexOf(b) : 100),
  );
  const result: ToolDecision[] = [];
  for (const category of order) {
    const ranked = marketTools
      .filter((tool) => tool.category === category)
      .sort(
        (a, b) =>
          score(b, r, selections) - score(a, r, selections) ||
          a.id.localeCompare(b.id),
      );
    const chosen =
      ranked.find((tool) => tool.id === selected[category]) || ranked[0];
    if (!chosen) continue;
    selections[category] = chosen.id;
    const evidence =
      category === "database"
        ? `${r.dataRequirements.map((d) => d.name).join(", ")}${r.userRoles.length > 1 ? " with multiple access roles" : ""}`
        : category === "ai"
          ? r.aiRequirements.map((a) => a.capability).join(", ")
          : category === "authentication"
            ? r.authentication.rationale
            : category === "frontend"
              ? `${r.platform.kind}, ${r.designPreferences.navigation} navigation and ${r.mustHaveFeatures
                  .slice(0, 2)
                  .map((f) => f.name)
                  .join(", ")}`
              : r.mustHaveFeatures
                  .slice(0, 2)
                  .map((f) => f.name)
                  .join(", ");
    result.push({
      category,
      selected: chosen,
      alternatives: ranked.filter((tool) => tool.id !== chosen.id).slice(0, 3),
      reason: `${chosen.responsibility}. This fits ${evidence || r.primaryGoal}; ${r.userSkillLevel} setup and ${r.budget === "free-first" ? "a free-first budget" : "the stated constraints"} were considered.`,
      criteria: [
        { name: "Project responsibility", value: chosen.responsibility },
        { name: "Setup", value: chosen.difficulty },
        { name: "Cost profile", value: chosen.cost },
        { name: "Capabilities", value: chosen.capabilities.join(", ") },
      ],
      selectedBy: selected[category] === chosen.id ? "user" : "recommendation",
    });
  }
  return result.sort(
    (a, b) =>
      relevantCategories(r).indexOf(a.category) -
      relevantCategories(r).indexOf(b.category),
  );
}
export function whyNotTool(
  r: ProjectRequirements,
  decision: ToolDecision,
  candidate: MarketTool,
) {
  return `${candidate.name} can handle ${candidate.responsibility.toLowerCase()}. For this ${r.domain} project, ${decision.selected.name} was selected because ${decision.reason} The main reason to choose ${candidate.name} instead would be a preference for ${candidate.capabilities.slice(0, 3).join(", ")}. Its tradeoff is: ${candidate.limitation} These are design-fit judgments, not measured provider benchmarks.`;
}
