import type {
  ApiEndpoint,
  DbTable,
  DbRelationship,
  RoutePage,
} from "./blueprint";
import type {
  BuildTask,
  MarketTool,
  ProjectRequirements,
  ToolDecision,
  ToolSelections,
} from "./projectRequirements";
export type FeatureKind =
  | "resume"
  | "chat"
  | "subscription"
  | "upload"
  | "search"
  | "notifications"
  | "admin"
  | "recommendations"
  | "booking"
  | "authentication"
  | "appearance"
  | "custom";
export type FeatureJob = "design" | "ui" | "coding";
export interface FeatureDraft {
  version: 1;
  id: string;
  request: string;
  answers: Record<string, string>;
  tools: Partial<Record<FeatureJob, string>>;
  createdAt: string;
}
export interface FeatureRecord {
  version: 1;
  draft: FeatureDraft;
  status: "draft" | "approved";
  title: string;
  approvedAt?: string;
}
export interface FeatureWorkspace {
  version: 1;
  records: FeatureRecord[];
}
export interface FeatureQuestion {
  id: string;
  text: string;
  options: string[];
  recommendation: string;
}
export interface FeatureFile {
  path: string;
  action: "create" | "inspect / modify";
  basis: "proposed" | "scan observation" | "responsibility";
  why: string;
  inputs: string[];
  actions: string[];
  states: string[];
}
export interface FeatureCheck {
  id: string;
  type: string;
  action: string;
  expected: string;
  failure: string;
}
export interface FeatureImplementation {
  id: string;
  kind: FeatureKind;
  name: string;
  purpose: string;
  user: string;
  request: string;
  complexity: "Low" | "Medium" | "High";
  flow: Array<{
    label: string;
    sees: string;
    action: string;
    loading: string;
    success: string;
    error: string;
    empty: string;
  }>;
  components: string[];
  page: RoutePage;
  files: FeatureFile[];
  endpoints: ApiEndpoint[];
  tables: DbTable[];
  relationships: DbRelationship[];
  schema: string;
  requirements: ProjectRequirements;
  decisions: ToolDecision[];
  selections: ToolSelections;
  tools: Record<FeatureJob, MarketTool>;
  areas: string[];
  dependencies: string[];
  newInfrastructure: string[];
  security: string[];
  performance: string[];
  edgeCases: string[];
  tests: FeatureCheck[];
  tasks: BuildTask[];
  done: string[];
  mvp: string[];
  later: string[];
  ai?: {
    input: string;
    output: string;
    validation: string;
    fallback: string;
    provider: string;
  };
  troubleshooting: Array<{ problem: string; checks: string[] }>;
}
