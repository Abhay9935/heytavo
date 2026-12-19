import type { FeatureWorkspace } from './featureImplementation';
import type { ProductPlan } from './projectRequirements';
export type ExperienceLevel = 'absolute_beginner' | 'junior_coder' | 'designer_switching' | 'intermediate';
export type TargetPlatform = 'web_app' | 'mobile_first' | 'fullstack_saas' | 'api_backend';
export type TechStackPreference = 'react_vite_tailwind' | 'nextjs_supabase' | 'mern_stack' | 'python_fastapi_react';

export interface RoutePage {
  id: string;
  name: string;
  path: string;
  type: 'public' | 'protected' | 'admin' | 'modal';
  purpose: string;
  userGoal: string;
  whoUsesIt?: string;
  keyComponents: string[];
  dataNeeded?: string[];
  actionsAvailable?: string[];
  beginnerTrap: string;
  wireframeHints: string[];
}

export interface ComponentNode {
  id: string;
  name: string;
  type: 'layout' | 'page' | 'widget' | 'atom';
  description: string;
  children?: ComponentNode[];
}

export interface ApiEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  summary: string;
  authRequired: boolean;
  requestPayload?: string;
  responsePayload: string;
  commonErrors: string[];
}

export interface DbField {
  name: string;
  type: string;
  isPrimary?: boolean;
  isForeign?: boolean;
  isNullable?: boolean;
  description: string;
}

export interface DbTable {
  id: string;
  name: string;
  description: string;
  fields: DbField[];
  sampleRow: Record<string, any>;
}

export interface DbRelationship {
  fromTable: string;
  fromField: string;
  toTable: string;
  toField: string;
  type: '1:1' | '1:N' | 'N:M';
}

export interface ColorSwatch {
  role: string;
  hex: string;
  label: string;
  tailwindClass: string;
  usage: string;
}

export interface AIToolGuide {
  id: string;
  name: string;
  category: 'code_editor' | 'ui_scaffolding' | 'chat_reasoning' | 'backend_platform';
  badge: string;
  bestFor: string;
  beginnerFriendliness: 1 | 2 | 3 | 4 | 5;
  pricingInfo: string;
  howToStart: string[];
  beginnerPromptTips: string;
  recommendedWorkflowOrder: number;
}

export interface GeneratedPrompt {
  id: string;
  category: 'Project Scaffolding' | 'UI Component' | 'Database & Schema' | 'API Route' | 'Debugging & Errors';
  targetTool: string;
  title: string;
  contextSummary: string;
  promptContent: string;
}

export type BuildGuidanceStatus =
  | 'not_started'
  | 'ready'
  | 'in_progress'
  | 'implemented'
  | 'needs_verification'
  | 'verified'
  | 'blocked';

export type BuildGuidancePhaseId =
  | 'overview'
  | 'setup'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'authentication'
  | 'integration'
  | 'ai'
  | 'testing'
  | 'security'
  | 'deployment'
  | 'debugging';

export interface BuildToolRecommendation {
  name: string;
  bestFor: string;
  reason: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  whereToUse: string;
  inputRequired: string[];
  expectedOutput: string[];
  alternative?: string;
  pricingNote?: string;
}

export interface BuildGuidanceStep {
  id: string;
  phase: BuildGuidancePhaseId;
  title: string;
  what: string;
  why: string;
  where: string[];
  how: string[];
  recommendedTool: BuildToolRecommendation;
  prompt: string;
  expectedResult: string[];
  afterAiGeneratesIt: string[];
  verification: string[];
  troubleshooting: { problem: string; fix: string }[];
  status: BuildGuidanceStatus;
  relatedScreen?: ScreenId;
  roadmapTaskId?: string;
  roadmapPhaseId?: string;
  suggestedPaths?: boolean;
}

export interface BuildGuidancePhase {
  id: BuildGuidancePhaseId;
  title: string;
  summary: string;
  steps: BuildGuidanceStep[];
}

export interface BuildGuidance {
  version: number;
  generatedFrom: 'blueprint';
  buildOrder: string[];
  firstVerticalSlice: {
    title: string;
    why: string;
    flow: string[];
    verification: string[];
  };
  environmentVariables: {
    name: string;
    scope: 'browser_safe' | 'server_secret';
    purpose: string;
  }[];
  phases: BuildGuidancePhase[];
}

export interface RoadmapTask {
  id: string;
  title: string;
  description: string;
  estimatedHours: number;
  completed: boolean;
  criticalBeginnerPitfall: string;
  deliverable: string;
  reason?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  dependencies?: string[];
  definitionOfDone?: string;
  verificationMethod?: string;
  relatedScreen?: ScreenId;
  source?: 'Original Blueprint' | 'Repository Scanner' | 'Security Controls' | 'QA Failure' | 'Mentor AI' | 'HeyTavo' | 'Build Guidance' | 'User Added Feature';
}

export interface RoadmapPhase {
  id: string;
  phaseNumber: number;
  phaseName: string;
  summary: string;
  estimatedHoursTotal: number;
  tasks: RoadmapTask[];
}

export interface SecurityGuideline {
  id: string;
  category: 'Authentication' | 'Environment Variables' | 'Database Safety' | 'XSS & Sanitation' | 'CORS & Rate Limiting';
  title: string;
  doThis: string;
  neverDoThis: string;
  codeGood: string;
  codeBad: string;
  explanation: string;
}

export interface TestCaseItem {
  id: string;
  title: string;
  type: 'Manual Smoke Test' | 'Unit Test (Vitest)' | 'API Test (Curl/Fetch)' | 'Edge Case';
  steps: string[];
  expectedResult: string;
  codeSample?: string;
}

export interface DeploymentPlatform {
  id: string;
  name: string;
  category: 'Frontend' | 'Fullstack/Backend' | 'Database' | 'Storage';
  recommendedTier: string;
  cost: string;
  setupSteps: string[];
  envVarsRequired: string[];
  bestPractices: string[];
}

export interface Blueprint {
  featureWorkspace?: FeatureWorkspace;
  /** Optional, backwards-compatible product requirements and derived build plan. */
  productPlan?: ProductPlan;
  overview: {
    tagline: string;
    summary: string;
    targetUser: string;
    complexityScore: 'Beginner-Friendly' | 'Moderate' | 'Advanced';
    estimatedDevDays: number;
    recommendedStack: {
      frontend: string;
      backend: string;
      database: string;
      styling: string;
      auth: string;
    };
    keyArchitectureHighlights: string[];
    mentorNoteForBeginner: string;
  };
  pages: RoutePage[];
  frontend: {
    recommendedFramework: string;
    rationale: string;
    stateManagementTool: string;
    stateRationale: string;
    folderStructure: string[];
    componentTree: ComponentNode[];
    starterHooks: { name: string; purpose: string }[];
  };
  backend: {
    architectureType: 'REST API' | 'Serverless Route Handlers' | 'tRPC';
    backendFramework: string;
    authStrategy: string;
    corsPolicy: string;
    endpoints: ApiEndpoint[];
    businessLogicServices: { name: string; responsibility: string }[];
  };
  database: {
    databaseEngine: 'PostgreSQL (Supabase)' | 'SQLite' | 'MongoDB' | 'Firebase Firestore' | 'PostgreSQL (Neon)' | 'PostgreSQL' | 'None';
    databaseRationale: string;
    featureSchemaDrafts?: Record<string,string>;
    tables: DbTable[];
    relationships: DbRelationship[];
    sqlSchemaPreview: string;
  };
  uiux: {
    colorPalette: ColorSwatch[];
    typography: {
      headingFont: string;
      bodyFont: string;
      codeFont: string;
      scaleNotes: string;
    };
    designRulesForBeginners: string[];
    accessibilityChecklist: string[];
  };
  aiTools: AIToolGuide[];
  promptGenerator: GeneratedPrompt[];
  buildGuidance?: BuildGuidance;
  roadmap: RoadmapPhase[];
  security: SecurityGuideline[];
  testing: TestCaseItem[];
  deployment: {
    primaryPlatform: DeploymentPlatform;
    databasePlatform: DeploymentPlatform;
    domainAndDnsGuide: string[];
    preLaunchChecklist: string[];
  };
  authentication?: any;
  geminiData?: any;
}

export interface Project {
  id: string;
  ownerId?: string;
  title: string;
  appIdea: string;
  appType?: string;
  skillLevel?: string;
  needsLogin?: boolean;
  needsAI?: boolean;
  needsPayments?: boolean;
  needsRealtime?: boolean;
  experienceLevel: ExperienceLevel;
  targetPlatform: TargetPlatform;
  techStackPreference: TechStackPreference;
  createdAt: string;
  updatedAt?: string;
  status?: 'active' | 'completed' | 'paused';
  archived?: boolean;
  archivedAt?: string | null;
  blueprint: Blueprint;
  /** Derived from an ownership query; not evidence of a completed blueprint. */
  blueprintStatus?: 'loaded' | 'missing';
}

export type ScreenId =
  | 'landing'
  | 'login'
  | 'create_project'
  | 'dashboard'
  | 'project_overview'
  | 'architecture_spec'
  | 'specification'
  | 'pages_planner'
  | 'frontend_planner'
  | 'backend_planner'
  | 'database_planner'
  | 'auth_planner'
  | 'uiux_planner'
  | 'learn'
  | 'courses'
  | 'practice'
  | 'code_editor'
  | 'projects'
  | 'skills'
  | 'profile'
  | 'achievements'
  | 'analytics'
  | 'settings'
  | 'models'
  | 'ai_tools'
  | 'ai_copilot'
  | 'ai_lab'
  | 'prompt_generator'
  | 'build_guide'
  | 'roadmap'
  | 'security'
  | 'testing'
  | 'deployment'
  | 'maintenance'
  | 'repository_health'
  | 'project_doctor'
  | 'error_center'
  | 'feature_builder'
  | 'vibe_workspace'
  | 'notifications'
  | 'whats_new'
  | 'privacy'
  | 'terms';

