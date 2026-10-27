import { newDiscovery } from "../src/components/discovery/discoveryEngine";
import { projectFromDiscovery } from "../src/components/discovery/discoveryProject";
export function implementationProjects() {
  const specs: Array<[string, string, Record<string, string>]> = [
    [
      "Portfolio",
      "Personal developer portfolio",
      {
        features: "Selected work, about me, contact links",
        users: "Potential employers",
        accounts: "No login",
        data: "No saved data",
        roles: "One primary user role",
      },
    ],
    [
      "Student learning",
      "Student learning platform",
      {
        features: "Lessons, study notes, practice quizzes, progress tracking",
        users: "College students",
        ai: "AI assistant",
        ai_context: "Learning goals and saved notes",
        data: "Study notes and progress",
      },
    ],
    [
      "E-commerce",
      "E-commerce store for handmade products",
      {
        features: "Product catalogue, cart, checkout, inventory",
        users: "Customers and sellers",
        roles: "Customers, sellers and administrators",
        payments: "Online checkout",
        data: "Products, orders and inventory",
      },
    ],
    [
      "SaaS dashboard",
      "SaaS feedback dashboard for project management teams",
      {
        features:
          "Organizations, projects, feedback collection, subscription dashboard",
        users: "Team members",
        roles: "Members and organization owners",
        payments: "Monthly subscription",
        data: "Organizations, projects, feedback and subscriptions",
      },
    ],
    [
      "Realtime collaboration",
      "Realtime collaboration workspace",
      {
        features: "Shared documents, discussions, presence",
        users: "Teams",
        realtime: "Realtime collaboration and presence",
        data: "Shared documents and memberships",
      },
    ],
    [
      "AI assistant",
      "Document research AI assistant",
      {
        features: "Upload papers, search evidence, save cited findings",
        users: "Researchers",
        ai: "Search/RAG",
        ai_context: "Private uploaded research papers with citations",
        uploads: "Private documents",
        data: "Documents, citations and research sessions",
      },
    ],
    [
      "Enterprise tool",
      "Internal enterprise case management tool",
      {
        features: "Assigned cases, audit history, approval workflow",
        users: "Employees",
        roles: "Agents, supervisors and administrators",
        constraints: "AWS infrastructure, SSO and privacy requirements",
        experience: "Advanced",
        scope: "Production product",
        data: "Cases, approvals and audit events",
      },
    ],
  ];
  return specs.map(([title, idea, extra], i) => {
    const draft = newDiscovery();
    draft.details.title = title;
    draft.answers = {
      idea,
      goal: `Help ${extra.users} complete ${extra.features}`,
      users: "Project users",
      journey:
        "Open workspace → complete the main action → review the saved outcome",
      features: "Core workflow",
      priorities: "Keep the core features we discussed",
      roles: "Members and owners",
      permissions:
        "Members access their own records; owners administer only their workspace",
      data: "Profiles and saved work",
      accounts: "Email/password",
      ai: "No AI",
      experience: "Beginner",
      scope: "Personal project",
      constraints: "Free tier first; solo builder",
      success:
        "The primary journey works after refresh and on mobile without cross-owner access",
      ...extra,
    };
    return {
      ...projectFromDiscovery(draft, "audit-user"),
      id: `guide-case-${i}`,
    };
  });
}
