import type { FeatureKind } from "../../types/featureImplementation";
export interface FeatureRecipe {
  name: string;
  purpose: string;
  flow: string[];
  components: string[];
  entity: string;
  fields: Array<[string, string, string]>;
  inputs: string[];
  output: string;
  ai: boolean;
  persist: boolean;
  private: boolean;
  backend: boolean;
  uploads: boolean;
  mvp: string[];
  later: string[];
  risks: string[];
}
export const featureRecipes: Record<FeatureKind, FeatureRecipe> = {
  resume: {
    name: "AI Resume Analyzer",
    purpose:
      "Help people improve a resume with explained, evidence-based feedback.",
    flow: [
      "Upload resume",
      "Validate and extract text",
      "Analyze against the selected role",
      "Show feedback",
      "Review recommendations",
    ],
    components: [
      "ResumeUploadCard",
      "AnalysisProgress",
      "ResumeFeedback",
      "SuggestionList",
    ],
    entity: "resume_analyses",
    fields: [
      [
        "file_name",
        "string",
        "Display name only; never trust it as an object path",
      ],
      [
        "score",
        "number",
        "Validate a bounded 0–100 advisory score; explain its limitations",
      ],
      ["strengths", "array", "Evidence-linked strengths"],
      ["weaknesses", "array", "Specific improvement areas"],
      ["recommendations", "array", "Actionable edits with reasons"],
    ],
    inputs: ["PDF or DOCX resume", "Optional job description"],
    output: "score, strengths, weaknesses, recommendations and limitations",
    ai: true,
    persist: false,
    private: true,
    backend: true,
    uploads: true,
    mvp: [
      "Upload and validate one resume",
      "Return explained structured feedback",
      "Handle retry and invalid files",
    ],
    later: [
      "Revision history if requested",
      "Job-specific comparisons",
      "Aggregate progress analytics",
    ],
    risks: [
      "Resumes contain personal data; obtain consent and define deletion/retention.",
      "Reject empty, encrypted, unsupported or oversized files; do not execute embedded content.",
      "A score is advisory, not a hiring decision or guaranteed ATS result.",
    ],
  },
  chat: {
    name: "Real-time chat",
    purpose:
      "Let authorized participants communicate within the project workflow.",
    flow: [
      "Open a conversation",
      "Load permitted messages",
      "Compose a message",
      "Validate membership and send",
      "Receive scoped live updates",
    ],
    components: [
      "ConversationList",
      "ChatWindow",
      "MessageList",
      "MessageInput",
      "ConnectionStatus",
    ],
    entity: "conversations",
    fields: [
      ["title", "string", "Conversation label"],
      [
        "member_ids",
        "array",
        "Verified members; maintain a separate membership policy",
      ],
      ["last_message_at", "timestamp", "Use for stable conversation ordering"],
    ],
    inputs: ["Conversation ID", "Message text"],
    output: "An authorized message with server timestamp and delivery state",
    ai: false,
    persist: true,
    private: true,
    backend: true,
    uploads: false,
    mvp: [
      "Member-scoped text messages",
      "Stable pagination and live subscription",
      "Reconnect without duplicating messages",
    ],
    later: [
      "Attachments",
      "Read receipts",
      "Typing indicators and moderation tooling",
    ],
    risks: [
      "Only conversation members may read or send messages.",
      "Sanitize message rendering, bound length and rate-limit sends.",
      "Reconcile out-of-order events and unsubscribe on sign-out or conversation changes.",
    ],
  },
  subscription: {
    name: "Payment subscription",
    purpose: "Grant paid access only after verified billing events.",
    flow: [
      "Review a plan",
      "Request checkout",
      "Complete provider checkout",
      "Verify signed payment event",
      "Refresh access and billing status",
    ],
    components: [
      "PlanPicker",
      "CheckoutButton",
      "BillingStatus",
      "BillingPortalLink",
    ],
    entity: "subscriptions",
    fields: [
      [
        "provider_customer_id",
        "string",
        "Server-owned provider customer reference",
      ],
      [
        "provider_subscription_id",
        "string",
        "Unique provider subscription reference",
      ],
      ["status", "string", "Verified state, not a client toggle"],
      ["plan_id", "string", "Server-approved plan"],
      [
        "current_period_end",
        "timestamp",
        "Current verified entitlement period",
      ],
    ],
    inputs: [
      "Server-approved plan ID",
      "Checkout return URL from an allow-list",
    ],
    output: "Checkout session and webhook-confirmed entitlement",
    ai: false,
    persist: true,
    private: true,
    backend: true,
    uploads: false,
    mvp: [
      "One paid plan",
      "Signed idempotent webhook",
      "Expired/canceled payment access handling",
    ],
    later: ["Multiple tiers", "Coupons", "Team billing"],
    risks: [
      "Never trust a browser success redirect as proof of payment.",
      "Verify signatures, server-side totals, unique event processing and ownership.",
      "Use provider-hosted payment details; never store card numbers.",
    ],
  },
  upload: {
    name: "File upload",
    purpose:
      "Let users attach validated files to the relevant project content.",
    flow: [
      "Choose a file",
      "Validate type and size",
      "Request scoped upload",
      "Upload and confirm metadata",
      "Open or delete permitted file",
    ],
    components: ["FilePicker", "UploadProgress", "FileList", "UploadError"],
    entity: "uploaded_files",
    fields: [
      [
        "object_key",
        "string",
        "Private storage key, never an arbitrary file-system path",
      ],
      ["file_name", "string", "Safe display name"],
      ["mime_type", "string", "Verify actual content type"],
      ["size_bytes", "number", "Bound server-side size"],
      ["status", "string", "pending, scanned or available"],
    ],
    inputs: ["An allowed file", "The parent resource reference"],
    output: "A validated file reference and safe access URL",
    ai: false,
    persist: true,
    private: true,
    backend: true,
    uploads: true,
    mvp: [
      "One allowed file category",
      "Scoped upload and delete",
      "Retry without orphaned files",
    ],
    later: ["Batch upload", "Preview processing", "Malware scanning workflow"],
    risks: [
      "Validate content and size on the trusted boundary, not only the file extension.",
      "Use signed access and limit retention; never make a private bucket public.",
      "Clean abandoned uploads and enforce parent-resource permissions.",
    ],
  },
  search: {
    name: "Search and filters",
    purpose:
      "Help users find relevant existing content without changing its access rules.",
    flow: [
      "Open existing content",
      "Enter a query",
      "Choose filters",
      "Fetch or filter permitted results",
      "Open a matching result",
    ],
    components: ["SearchInput", "FilterControls", "ResultList", "EmptyResults"],
    entity: "",
    fields: [],
    inputs: ["Bounded query", "Allowed filters and cursor"],
    output: "Matching authorized records and a stable next cursor",
    ai: false,
    persist: false,
    private: false,
    backend: false,
    uploads: false,
    mvp: [
      "One useful query field",
      "Relevant filters",
      "Readable empty and error states",
    ],
    later: [
      "Full-text indexing",
      "Saved searches",
      "Semantic search only if justified",
    ],
    risks: [
      "Apply ownership filters before searching; do not leak titles or counts of private records.",
      "Whitelist sortable/filterable fields and parameterize queries.",
      "Cancel stale searches and debounce typing; do not download an entire large database.",
    ],
  },
  notifications: {
    name: "Notification system",
    purpose:
      "Make relevant workflow updates visible without overwhelming users.",
    flow: [
      "A domain event occurs",
      "Apply recipient and preference rules",
      "Create a notification",
      "Deliver to the selected channel",
      "Read or manage preferences",
    ],
    components: [
      "NotificationBell",
      "NotificationInbox",
      "NotificationItem",
      "NotificationPreferences",
    ],
    entity: "notifications",
    fields: [
      ["recipient_id", "string", "Verified recipient"],
      [
        "event_key",
        "string",
        "Unique recipient/event key to prevent duplicates",
      ],
      ["message", "string", "Safe minimal display content"],
      ["read_at", "timestamp", "Nullable read acknowledgement"],
    ],
    inputs: ["Trusted domain event", "Recipient preferences"],
    output: "A deduplicated owner-scoped notification and delivery status",
    ai: false,
    persist: true,
    private: true,
    backend: true,
    uploads: false,
    mvp: [
      "One meaningful trigger",
      "Private inbox and unread state",
      "Recipient preferences",
    ],
    later: [
      "Email/push delivery if requested",
      "Digest scheduling",
      "Delivery analytics",
    ],
    risks: [
      "Do not expose private details in email subjects or device previews.",
      "Deduplicate events and respect preferences and permission changes.",
      "Do not claim delivery just because a queue accepted the event.",
    ],
  },
  admin: {
    name: "Admin dashboard",
    purpose:
      "Give explicitly authorized operators the minimum controls needed to manage the product.",
    flow: [
      "Verify an operator role",
      "Load a scoped management list",
      "Review a record",
      "Confirm an allowed action",
      "Write an audit event",
    ],
    components: [
      "AdminAccessBoundary",
      "AdminRecordList",
      "ActionConfirmation",
      "AuditHistory",
    ],
    entity: "admin_audit_events",
    fields: [
      ["actor_id", "string", "Verified privileged actor"],
      ["action", "string", "Allowed administrative action"],
      ["resource_id", "string", "Affected resource"],
      ["outcome", "string", "Minimal redacted audit outcome"],
    ],
    inputs: ["Allowed action", "Resource ID", "Expected record version"],
    output: "Authorized change and redacted audit reference",
    ai: false,
    persist: true,
    private: true,
    backend: true,
    uploads: false,
    mvp: [
      "One real management action",
      "Server-enforced role permissions",
      "Confirmation and audit trail",
    ],
    later: [
      "Bulk operations",
      "Fine-grained role editor",
      "Operational analytics",
    ],
    risks: [
      "A hidden menu or a client role flag is not authorization.",
      "Prevent privilege escalation and cross-workspace management.",
      "Require re-authentication for sensitive actions and redact audit payloads.",
    ],
  },
  recommendations: {
    name: "Recommendation engine",
    purpose:
      "Suggest relevant next actions or content using permitted project signals.",
    flow: [
      "Collect consented signals",
      "Select permitted candidate content",
      "Rank and explain candidates",
      "Validate and filter the output",
      "Show recommendations with feedback",
    ],
    components: [
      "RecommendationList",
      "RecommendationReason",
      "PreferenceControls",
      "RecommendationFallback",
    ],
    entity: "recommendation_feedback",
    fields: [
      ["item_id", "string", "Candidate content reference"],
      ["feedback", "string", "Helpful, dismiss or not-relevant"],
      ["reason", "string", "Optional bounded user feedback"],
    ],
    inputs: [
      "Consented preferences or activity",
      "Permitted candidate content",
    ],
    output: "Ranked candidate IDs with explanations and uncertainty",
    ai: true,
    persist: true,
    private: true,
    backend: true,
    uploads: false,
    mvp: [
      "Explicit preferences",
      "Rank existing permitted candidates",
      "Explain and allow dismissals",
    ],
    later: [
      "Learn from consented feedback",
      "Controlled experiments",
      "Personalization analytics",
    ],
    risks: [
      "Do not infer sensitive traits or send unnecessary personal data to the model.",
      "Reject nonexistent or unauthorized candidate IDs.",
      "Provide a deterministic useful ordering when AI is unavailable.",
    ],
  },
  booking: {
    name: "Booking system",
    purpose:
      "Reserve an available resource while preventing conflicting reservations.",
    flow: [
      "Browse availability",
      "Choose a resource and time",
      "Validate availability and permission",
      "Reserve atomically",
      "Confirm, view or cancel booking",
    ],
    components: [
      "AvailabilityPicker",
      "BookingForm",
      "BookingConfirmation",
      "BookingHistory",
    ],
    entity: "bookings",
    fields: [
      ["resource_id", "string", "Bookable resource"],
      [
        "starts_at",
        "timestamp",
        "Store in UTC and display the chosen time zone",
      ],
      ["ends_at", "timestamp", "Must follow starts_at"],
      ["status", "string", "confirmed or canceled"],
      ["version", "number", "Guard concurrent transitions"],
    ],
    inputs: ["Resource ID", "Start/end time", "Time zone"],
    output: "A confirmed reservation or explicit availability conflict",
    ai: false,
    persist: true,
    private: true,
    backend: true,
    uploads: false,
    mvp: [
      "One resource type",
      "Atomic conflict detection",
      "Confirmation and cancellation",
    ],
    later: [
      "Waitlists",
      "Recurring reservations",
      "Payment integration only if requested",
    ],
    risks: [
      "Enforce non-overlap in a database transaction or equivalent invariant.",
      "Handle time zones and daylight-saving boundaries explicitly.",
      "A stale availability screen must not authorize a conflicting booking.",
    ],
  },
  authentication: {
    name: "Authentication",
    purpose:
      "Verify identity and restore users to the permitted part of the existing application.",
    flow: [
      "Choose sign-in method",
      "Verify with selected provider",
      "Establish a session",
      "Load permitted profile",
      "Restore the requested route",
    ],
    components: [
      "SignInForm",
      "SessionBoundary",
      "AccountMenu",
      "SessionExpired",
    ],
    entity: "",
    fields: [],
    inputs: ["Provider sign-in flow", "Allow-listed return route"],
    output: "Verified identity and an authorized application session",
    ai: false,
    persist: false,
    private: true,
    backend: true,
    uploads: false,
    mvp: [
      "One selected sign-in method",
      "Restore session after refresh",
      "Server/data authorization and sign-out",
    ],
    later: [
      "Additional providers",
      "MFA according to risk",
      "Organization SSO if required",
    ],
    risks: [
      "Never store plain-text passwords or trust a client-supplied user ID.",
      "Use safe callback URLs and avoid account enumeration.",
      "Test revocation, session expiry and cross-owner access.",
    ],
  },
  appearance: {
    name: "Dark mode",
    purpose:
      "Make appearance comfortable while preserving accessibility and the existing visual identity.",
    flow: [
      "Open appearance controls",
      "Choose System, Light or Dark",
      "Apply consistent design tokens",
      "Save the preference",
      "Restore it on refresh",
    ],
    components: ["ThemeToggle", "ThemeProvider", "AppearanceSettings"],
    entity: "",
    fields: [],
    inputs: ["System, Light or Dark preference"],
    output: "A readable, persistent theme preference",
    ai: false,
    persist: false,
    private: false,
    backend: false,
    uploads: false,
    mvp: [
      "Theme tokens",
      "System/light/dark control",
      "Refresh persistence and contrast checks",
    ],
    later: [
      "Cross-device preference sync if requested",
      "Additional accessible themes",
    ],
    risks: [
      "Avoid a flash of the wrong theme on initial load.",
      "Do not change semantic colors without checking contrast.",
      "Use the existing theme system rather than creating a parallel provider.",
    ],
  },
  custom: {
    name: "Requested feature",
    purpose:
      "Implement the requested user-visible outcome within the existing project.",
    flow: [
      "Open the relevant page",
      "Provide the requested input",
      "Validate the action",
      "Perform the allowed operation",
      "Show the result",
    ],
    components: ["FeatureEntry", "FeatureAction", "FeatureResult"],
    entity: "",
    fields: [],
    inputs: ["Input defined in the approved feature brief"],
    output: "The agreed result from feature discovery",
    ai: false,
    persist: false,
    private: false,
    backend: false,
    uploads: false,
    mvp: [
      "One concrete action and result",
      "Loading/error behavior",
      "An observable acceptance check",
    ],
    later: ["Additional cases after validating the first slice"],
    risks: [
      "Resolve unknown data and permission decisions before implementing privileged behavior.",
      "Reuse existing modules and inspect repository structure before assigning paths.",
    ],
  },
};
