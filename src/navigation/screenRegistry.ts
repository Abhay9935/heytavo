import React, { lazy } from 'react';
import type { ScreenId } from '../types/blueprint';

const lazyRoute = <T extends React.ComponentType<any>>(loader: () => Promise<{ default: T }>) =>
  lazy(async () => {
    try {
      return await loader();
    } catch (firstError) {
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      try {
        return await loader();
      } catch (secondError) {
        console.error('HeyTavo route module failed after retry:', secondError, { firstError });
        throw secondError;
      }
    }
  });

const LandingScreen = lazyRoute(() => import('../components/screens/LandingScreen').then((m) => ({ default: m.LandingScreen })));
const LoginScreen = lazyRoute(() => import('../components/screens/LoginScreen').then((m) => ({ default: m.LoginScreen })));
const CreateProjectScreen = lazyRoute(() => import('../components/screens/CreateProjectScreen').then((m) => ({ default: m.CreateProjectScreen })));
const ProductDashboard = lazyRoute(() => import('../components/playbook/ProductDashboard').then((m) => ({ default: m.ProductDashboard })));
const DashboardScreen = lazyRoute(() => import('../components/screens/DashboardScreen').then((m) => ({ default: m.DashboardScreen })));
const ArchitectureSpecScreen = lazyRoute(() => import('../components/screens/ArchitectureSpecScreen').then((m) => ({ default: m.ArchitectureSpecScreen })));
const SpecificationScreen = lazyRoute(() => import('../components/screens/SpecificationScreen').then((m) => ({ default: m.SpecificationScreen })));
const PagesPlannerScreen = lazyRoute(() => import('../components/screens/PagesPlannerScreen').then((m) => ({ default: m.PagesPlannerScreen })));
const FrontendPlannerScreen = lazyRoute(() => import('../components/screens/FrontendPlannerScreen').then((m) => ({ default: m.FrontendPlannerScreen })));
const BackendPlannerScreen = lazyRoute(() => import('../components/screens/BackendPlannerScreen').then((m) => ({ default: m.BackendPlannerScreen })));
const DatabasePlannerScreen = lazyRoute(() => import('../components/screens/DatabasePlannerScreen').then((m) => ({ default: m.DatabasePlannerScreen })));
const AuthPlannerScreen = lazyRoute(() => import('../components/screens/AuthPlannerScreen').then((m) => ({ default: m.AuthPlannerScreen })));
const UIUXPlannerScreen = lazyRoute(() => import('../components/screens/UIUXPlannerScreen').then((m) => ({ default: m.UIUXPlannerScreen })));
const ProjectTools = lazyRoute(() => import('../components/playbook/ProjectTools').then((m) => ({ default: m.ProjectTools })));
const ProjectsScreen = lazyRoute(() => import('../components/screens/ProjectsScreen').then((m) => ({ default: m.ProjectsScreen })));
const ProfileScreen = lazyRoute(() => import('../components/screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen })));
const SettingsScreen = lazyRoute(() => import('../components/screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen })));
const ModelsWorkspace = lazyRoute(() => import('../components/screens/ModelsWorkspace').then((m) => ({ default: m.ModelsWorkspace })));
const AICopilotScreen = lazyRoute(() => import('../components/screens/AICopilotScreen').then((m) => ({ default: m.AICopilotScreen })));
const AIInnovationLabScreen = lazyRoute(() => import('../components/screens/AIInnovationLabScreen').then((m) => ({ default: m.AIInnovationLabScreen })));
const PromptGeneratorScreen = lazyRoute(() => import('../components/screens/PromptGeneratorScreen').then((m) => ({ default: m.PromptGeneratorScreen })));
const BuildGuideScreen = lazyRoute(() => import('../components/screens/BuildGuideScreen').then((m) => ({ default: m.BuildGuideScreen })));
const RoadmapScreen = lazyRoute(() => import('../components/screens/RoadmapScreen').then((m) => ({ default: m.RoadmapScreen })));
const SecurityScreen = lazyRoute(() => import('../components/screens/SecurityScreen').then((m) => ({ default: m.SecurityScreen })));
const TestingScreen = lazyRoute(() => import('../components/screens/TestingScreen').then((m) => ({ default: m.TestingScreen })));
const MaintenanceScreen = lazyRoute(() => import('../components/screens/MaintenanceScreen').then((m) => ({ default: m.MaintenanceScreen })));
const DeploymentScreen = lazyRoute(() => import('../components/screens/DeploymentScreen').then((m) => ({ default: m.DeploymentScreen })));
const RepositoryHealthScreen = lazyRoute(() => import('../components/screens/RepositoryHealthScreen').then((m) => ({ default: m.RepositoryHealthScreen })));
const ProjectDoctorScreen = lazyRoute(() => import('../components/screens/ProjectDoctorScreen').then((m) => ({ default: m.ProjectDoctorScreen })));
const ErrorCenterScreen = lazyRoute(() => import('../components/screens/ErrorCenterScreen').then((m) => ({ default: m.ErrorCenterScreen })));
const FeatureBuilderScreen = lazyRoute(() => import('../components/screens/FeatureBuilderScreen').then((m) => ({ default: m.FeatureBuilderScreen })));
const VibeWorkspaceScreen = lazyRoute(() => import('../components/screens/VibeWorkspaceScreen').then((m) => ({ default: m.VibeWorkspaceScreen })));
const NotificationsScreen = lazyRoute(() => import('../components/screens/NotificationsScreen').then((m) => ({ default: m.NotificationsScreen })));
const WhatsNewScreen = lazyRoute(() => import('../components/screens/WhatsNewScreen').then((m) => ({ default: m.WhatsNewScreen })));
const PrivacyPolicyScreen = lazyRoute(() => import('../components/screens/LegalScreen').then((m) => ({ default: m.PrivacyPolicyScreen })));
const TermsOfServiceScreen = lazyRoute(() => import('../components/screens/LegalScreen').then((m) => ({ default: m.TermsOfServiceScreen })));

// Legacy URLs are normalized at the navigation boundary, never rendered as extra screens.
export const screenAliases = {
  learn: 'build_guide',
  courses: 'build_guide',
  practice: 'projects',
  code_editor: 'projects',
  skills: 'dashboard',
  achievements: 'dashboard',
  analytics: 'dashboard',
} as const;
export type CanonicalScreenId = Exclude<ScreenId, keyof typeof screenAliases>;

export const screenRegistry = {
  landing: { component: LandingScreen, title: 'Home', parent: 'landing', requiresProject: false, public: true },
  login: { component: LoginScreen, title: 'Sign In', parent: 'landing', requiresProject: false, public: true },
  create_project: { component: CreateProjectScreen, title: 'New Project', parent: 'landing', requiresProject: false, public: true },
  dashboard: { component: DashboardScreen, title: 'Dashboard', parent: 'landing', requiresProject: false, public: false },
  project_overview: { component: ProductDashboard, title: 'Project Overview', parent: 'projects', requiresProject: true, public: false },
  architecture_spec: { component: ArchitectureSpecScreen, title: 'Blueprints', parent: 'dashboard', requiresProject: true, public: false },
  specification: { component: SpecificationScreen, title: 'Specification', parent: 'architecture_spec', requiresProject: true, public: false },
  pages_planner: { component: PagesPlannerScreen, title: 'Required Pages', parent: 'architecture_spec', requiresProject: true, public: false },
  frontend_planner: { component: FrontendPlannerScreen, title: 'Frontend', parent: 'architecture_spec', requiresProject: true, public: false },
  backend_planner: { component: BackendPlannerScreen, title: 'Backend & APIs', parent: 'architecture_spec', requiresProject: true, public: false },
  database_planner: { component: DatabasePlannerScreen, title: 'Database', parent: 'architecture_spec', requiresProject: true, public: false },
  auth_planner: { component: AuthPlannerScreen, title: 'Authentication', parent: 'architecture_spec', requiresProject: true, public: false },
  uiux_planner: { component: UIUXPlannerScreen, title: 'UI/UX', parent: 'architecture_spec', requiresProject: false, public: false },
  projects: { component: ProjectsScreen, title: 'Workspaces', parent: 'dashboard', requiresProject: false, public: false },
  profile: { component: ProfileScreen, title: 'Profile', parent: 'dashboard', requiresProject: false, public: false },
  settings: { component: SettingsScreen, title: 'Settings', parent: 'dashboard', requiresProject: false, public: false },
  models: { component: ModelsWorkspace, title: 'Models', parent: 'settings', requiresProject: false, public: false },
  ai_tools: { component: ProjectTools, title: 'Project Tools', parent: 'architecture_spec', requiresProject: true, public: false },
  ai_copilot: { component: AICopilotScreen, title: 'Tavo AI', parent: 'dashboard', requiresProject: true, public: false },
  ai_lab: { component: AIInnovationLabScreen, title: 'AI Experiments', parent: 'ai_copilot', requiresProject: true, public: false },
  prompt_generator: { component: PromptGeneratorScreen, title: 'Prompt Studio', parent: 'ai_copilot', requiresProject: true, public: false },
  build_guide: { component: BuildGuideScreen, title: 'Implementation Guide', parent: 'projects', requiresProject: true, public: false },
  roadmap: { component: RoadmapScreen, title: 'Roadmap', parent: 'dashboard', requiresProject: true, public: false },
  security: { component: SecurityScreen, title: 'Security', parent: 'deployment', requiresProject: true, public: false },
  testing: { component: TestingScreen, title: 'Testing', parent: 'roadmap', requiresProject: true, public: false },
  maintenance: { component: MaintenanceScreen, title: 'Maintenance', parent: 'deployment', requiresProject: true, public: false },
  deployment: { component: DeploymentScreen, title: 'Deploy', parent: 'dashboard', requiresProject: true, public: false },
  repository_health: { component: RepositoryHealthScreen, title: 'Repository Health', parent: 'deployment', requiresProject: true, public: false },
  project_doctor: { component: ProjectDoctorScreen, title: 'Project Doctor', parent: 'projects', requiresProject: true, public: false },
  error_center: { component: ErrorCenterScreen, title: 'Error Center', parent: 'projects', requiresProject: false, public: false },
  feature_builder: { component: FeatureBuilderScreen, title: 'Feature Builder', parent: 'projects', requiresProject: true, public: false },
  vibe_workspace: { component: VibeWorkspaceScreen, title: 'HeyTavo Studio', parent: 'projects', requiresProject: true, public: false },
  notifications: { component: NotificationsScreen, title: 'Notifications', parent: 'dashboard', requiresProject: false, public: false },
  whats_new: { component: WhatsNewScreen, title: "What's New", parent: 'notifications', requiresProject: false, public: false },
  privacy: { component: PrivacyPolicyScreen, title: 'Privacy Policy', parent: 'landing', requiresProject: false, public: true },
  terms: { component: TermsOfServiceScreen, title: 'Terms of Service', parent: 'landing', requiresProject: false, public: true },
} satisfies Record<CanonicalScreenId, { component: React.ElementType; title: string; parent: ScreenId; requiresProject: boolean; public: boolean }>;

export function resolveScreenId(value: unknown): CanonicalScreenId | null {
  if (typeof value !== 'string') return null;
  if (Object.hasOwn(screenAliases, value)) return screenAliases[value as keyof typeof screenAliases];
  return Object.hasOwn(screenRegistry, value) ? value as CanonicalScreenId : null;
}

export const screenLabels = Object.fromEntries([...Object.entries(screenRegistry).map(([id, entry]) => [id, entry.title]), ...Object.entries(screenAliases).map(([id, target]) => [id, screenRegistry[target].title])]) as Record<ScreenId, string>;
