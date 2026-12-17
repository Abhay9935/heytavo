import type { BuildGuidancePhaseId, ScreenId } from "./blueprint";

export type SkillLevel = "beginner" | "intermediate" | "advanced";
export type ProductDomain =
  | "healthcare"
  | "reservations"
  | "student_records"
  | "feedback"
  | "booking"
  | "education"
  | "commerce"
  | "delivery"
  | "management"
  | "portfolio"
  | "research"
  | "collaboration"
  | "enterprise"
  | "custom";
export type RequirementOrigin = "requested" | "recommended" | "imported";
export interface UserRole {
  id: string;
  name: string;
  goal: string;
  permissions: string[];
}
export interface JourneyStep {
  id: string;
  label: string;
  outcome: string;
  roleId: string;
}
export interface ProductFeature {
  id: string;
  name: string;
  outcome: string;
  priority: "must" | "should" | "future";
  origin: RequirementOrigin;
}
export interface DataRequirement {
  name: string;
  purpose: string;
  owner: string;
  private: boolean;
  retention: string;
}
export interface ProjectRequirements {
  version: 1;
  idea: string;
  problem: string;
  existingSolution: string;
  targetUsers: string[];
  userRoles: UserRole[];
  primaryGoal: string;
  coreUserJourney: JourneyStep[];
  mustHaveFeatures: ProductFeature[];
  futureFeatures: ProductFeature[];
  dataRequirements: DataRequirement[];
  authentication: {
    required: boolean;
    methods: string[];
    publicAccess: string;
    rationale: string;
    origin: RequirementOrigin;
  };
  aiRequirements: Array<{
    id: string;
    capability: string;
    context: string[];
    output: string;
    validation: string;
    fallback: string;
  }>;
  payments: { enabled: boolean; model: string; online: boolean };
  realtimeRequirements: string[];
  uploads: { enabled: boolean; purpose: string };
  notifications: { enabled: boolean; triggers: string[] };
  platform: { kind: string; mobilePriority: boolean };
  designPreferences: {
    style: string;
    navigation: "sidebar" | "navbar";
    density: "comfortable" | "balanced" | "compact";
    theme: string;
    accessibility: string[];
  };
  technicalConstraints: string[];
  budget: "free-first" | "flexible" | "enterprise";
  deadline: string;
  projectContext: string;
  successCriteria: string[];
  userSkillLevel: SkillLevel;
  domain: ProductDomain;
  unanswered: string[];
}
export type ToolCategory =
  | "design"
  | "prototyping"
  | "frontend"
  | "backend"
  | "database"
  | "authentication"
  | "ai"
  | "vector"
  | "storage"
  | "payments"
  | "email"
  | "notifications"
  | "analytics"
  | "monitoring"
  | "testing"
  | "security"
  | "deployment"
  | "management"
  | "coding";
export interface MarketTool {
  id: string;
  name: string;
  provider: string;
  category: ToolCategory;
  responsibility: string;
  difficulty: SkillLevel;
  cost: "Free tier" | "Paid" | "Usage-based" | "Depends";
  capabilities: string[];
  limitation: string;
  website: string;
}
export interface ToolDecision {
  category: ToolCategory;
  selected: MarketTool;
  alternatives: MarketTool[];
  reason: string;
  criteria: Array<{ name: string; value: string }>;
  selectedBy: "recommendation" | "user";
}
export type ToolSelections = Partial<Record<ToolCategory, string>>;
export interface DashboardWidget {
  id: string;
  kind:
    | "journey"
    | "checklist"
    | "kanban"
    | "data"
    | "ai"
    | "content"
    | "metrics"
    | "actions";
  title: string;
  purpose: string;
  items: string[];
  action: { label: string; screen: ScreenId };
  roles: string[];
  liveData: boolean;
}
export interface DashboardConfig {
  primaryGoal: string;
  primaryAction: { label: string; screen: ScreenId };
  widgets: DashboardWidget[];
  aiInsightsEnabled: boolean;
  layout:
    "learning" | "operations" | "kanban" | "launch" | "research" | "workspace";
}
export interface PageSpecification {
  id: string;
  name: string;
  route: string;
  purpose: string;
  userGoal: string;
  role: string;
  authRequired: boolean;
  components: string[];
  fields: string[];
  buttons: Array<{ label: string; action: string; result: string }>;
  dataRead: string[];
  dataWritten: string[];
  services: string[];
  states: {
    loading: string;
    empty: string;
    success: string;
    error: string;
    permission: string;
  };
  responsive: string;
  accessibility: string[];
  acceptanceCriteria: string[];
}
export interface FeatureSpecification {
  id: string;
  name: string;
  what: string;
  why: string;
  userExperience: string[];
  frontend: string;
  backend: string;
  database: string;
  security: string;
  edgeCases: string[];
  testing: string[];
  doneWhen: string[];
}
export interface BuildTask {
  id: string;
  phase: BuildGuidancePhaseId;
  title: string;
  goal: string;
  why: string;
  prerequisites: string[];
  whatYouBuild: string[];
  filesToCreate: string[];
  filesToModify: string[];
  implementation: string[];
  dataFlow: string[];
  expectedResult: string[];
  prompt: string;
  tests: string[];
  commonMistakes: string[];
  troubleshooting: Array<{ problem: string; fix: string }>;
  definitionOfDone: string[];
  nextStep: string;
  example: string;
  completed: boolean;
}
export interface ProductPlan {
  version: 1;
  requirements: ProjectRequirements;
  selections: ToolSelections;
  decisions: ToolDecision[];
  dashboard: DashboardConfig;
  pages: PageSpecification[];
  features: FeatureSpecification[];
  tasks: BuildTask[];
  generatedFrom: "discovery" | "saved-blueprint";
}
