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
        console.error('DevMentor route module failed after retry:', secondError, { firstError });
        throw secondError;
      }
    }
  });

const LandingScreen = lazyRoute(() => import('../components/screens/LandingScreen').then((m) => ({ default: m.LandingScreen })));
const LoginScreen = lazyRoute(() => import('../components/screens/LoginScreen').then((m) => ({ default: m.LoginScreen })));
const CreateProjectScreen = lazyRoute(() => import('../components/screens/CreateProjectScreen').then((m) => ({ default: m.CreateProjectScreen })));
const DashboardScreen = lazyRoute(() => import('../components/screens/DashboardScreen').then((m) => ({ default: m.DashboardScreen })));
const ArchitectureSpecScreen = lazyRoute(() => import('../components/screens/ArchitectureSpecScreen').then((m) => ({ default: m.ArchitectureSpecScreen })));
const SpecificationScreen = lazyRoute(() => import('../components/screens/SpecificationScreen').then((m) => ({ default: m.SpecificationScreen })));
const PagesPlannerScreen = lazyRoute(() => import('../components/screens/PagesPlannerScreen').then((m) => ({ default: m.PagesPlannerScreen })));
const FrontendPlannerScreen = lazyRoute(() => import('../components/screens/FrontendPlannerScreen').then((m) => ({ default: m.FrontendPlannerScreen })));
const BackendPlannerScreen = lazyRoute(() => import('../components/screens/BackendPlannerScreen').then((m) => ({ default: m.BackendPlannerScreen })));
const DatabasePlannerScreen = lazyRoute(() => import('../components/screens/DatabasePlannerScreen').then((m) => ({ default: m.DatabasePlannerScreen })));
const AuthPlannerScreen = lazyRoute(() => import('../components/screens/AuthPlannerScreen').then((m) => ({ default: m.AuthPlannerScreen })));
const UIUXPlannerScreen = lazyRoute(() => import('../components/screens/UIUXPlannerScreen').then((m) => ({ default: m.UIUXPlannerScreen })));
const AIToolsAdvisorScreen = lazyRoute(() => import('../components/screens/AIToolsAdvisorScreen').then((m) => ({ default: m.AIToolsAdvisorScreen })));
const ProjectsScreen = lazyRoute(() => import('../components/screens/ProjectsScreen').then((m) => ({ default: m.ProjectsScreen })));
const SkillGalaxyScreen = lazyRoute(() => import('../components/screens/SkillGalaxyScreen').then((m) => ({ default: m.SkillGalaxyScreen })));
const AchievementsScreen = lazyRoute(() => import('../components/screens/AchievementsScreen').then((m) => ({ default: m.AchievementsScreen })));
const AnalyticsScreen = lazyRoute(() => import('../components/screens/AnalyticsScreen').then((m) => ({ default: m.AnalyticsScreen })));
const ProfileScreen = lazyRoute(() => import('../components/screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen })));
const SettingsScreen = lazyRoute(() => import('../components/screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen })));
const AcademyScreen = lazyRoute(() => import('../components/screens/AcademyScreen').then((m) => ({ default: m.AcademyScreen })));
const PracticeScreen = lazyRoute(() => import('../components/screens/PracticeScreen').then((m) => ({ default: m.PracticeScreen })));
const AICopilotScreen = lazyRoute(() => import('../components/screens/AICopilotScreen').then((m) => ({ default: m.AICopilotScreen })));
const AIInnovationLabScreen = lazyRoute(() => import('../components/screens/AIInnovationLabScreen').then((m) => ({ default: m.AIInnovationLabScreen })));
const PromptGeneratorScreen = lazyRoute(() => import('../components/screens/PromptGeneratorScreen').then((m) => ({ default: m.PromptGeneratorScreen })));
const BuildGuideScreen = lazyRoute(() => import('../components/screens/BuildGuideScreen').then((m) => ({ default: m.BuildGuideScreen })));
const RoadmapScreen = lazyRoute(() => import('../components/screens/RoadmapScreen').then((m) => ({ default: m.RoadmapScreen })));
const SecurityScreen = lazyRoute(() => import('../components/screens/SecurityScreen').then((m) => ({ default: m.SecurityScreen })));
const TestingScreen = lazyRoute(() => import('../components/screens/TestingScreen').then((m) => ({ default: m.TestingScreen })));
const DeploymentScreen = lazyRoute(() => import('../components/screens/DeploymentScreen').then((m) => ({ default: m.DeploymentScreen })));
const RepositoryHealthScreen = lazyRoute(() => import('../components/screens/RepositoryHealthScreen').then((m) => ({ default: m.RepositoryHealthScreen })));
const ProjectDoctorScreen = lazyRoute(() => import('../components/screens/ProjectDoctorScreen').then((m) => ({ default: m.ProjectDoctorScreen })));
const ErrorCenterScreen = lazyRoute(() => import('../components/screens/ErrorCenterScreen').then((m) => ({ default: m.ErrorCenterScreen })));
const FeatureBuilderScreen = lazyRoute(() => import('../components/screens/FeatureBuilderScreen').then((m) => ({ default: m.FeatureBuilderScreen })));
const VibeWorkspaceScreen = lazyRoute(() => import('../components/screens/VibeWorkspaceScreen').then((m) => ({ default: m.VibeWorkspaceScreen })));
const NotificationsScreen = lazyRoute(() => import('../components/screens/NotificationsScreen').then((m) => ({ default: m.NotificationsScreen })));
const WhatsNewScreen = lazyRoute(() => import('../components/screens/WhatsNewScreen').then((m) => ({ default: m.WhatsNewScreen })));

// Legacy URLs are normalized at the navigation boundary, never rendered as extra screens.
export const screenAliases = { courses: 'learn', code_editor: 'practice' } as const;
export type CanonicalScreenId = Exclude<ScreenId, keyof typeof screenAliases>;

export const screenRegistry = {
  landing: { component: LandingScreen, title: 'Home', parent: 'landing', requiresProject: false, public: true },
  login: { component: LoginScreen, title: 'Sign In', parent: 'landing', requiresProject: false, public: true },
  create_project: { component: CreateProjectScreen, title: 'Create Project', parent: 'landing', requiresProject: false, public: false },
  dashboard: { component: DashboardScreen, title: 'Dashboard', parent: 'landing', requiresProject: true, public: false },
  architecture_spec: { component: ArchitectureSpecScreen, title: 'Architecture Hub', parent: 'dashboard', requiresProject: true, public: false },
  specification: { component: SpecificationScreen, title: 'Specification', parent: 'dashboard', requiresProject: true, public: false },
  pages_planner: { component: PagesPlannerScreen, title: 'Required Pages', parent: 'dashboard', requiresProject: true, public: false },
  frontend_planner: { component: FrontendPlannerScreen, title: 'Frontend', parent: 'dashboard', requiresProject: true, public: false },
  backend_planner: { component: BackendPlannerScreen, title: 'Backend & APIs', parent: 'dashboard', requiresProject: true, public: false },
  database_planner: { component: DatabasePlannerScreen, title: 'Database', parent: 'dashboard', requiresProject: true, public: false },
  auth_planner: { component: AuthPlannerScreen, title: 'Authentication', parent: 'dashboard', requiresProject: true, public: false },
  uiux_planner: { component: UIUXPlannerScreen, title: 'UI/UX', parent: 'dashboard', requiresProject: true, public: false },
  learn: { component: AcademyScreen, title: 'Learn', parent: 'landing', requiresProject: false, public: false },
  practice: { component: PracticeScreen, title: 'Practice', parent: 'landing', requiresProject: false, public: false },
  projects: { component: ProjectsScreen, title: 'Projects', parent: 'landing', requiresProject: false, public: false },
  skills: { component: SkillGalaxyScreen, title: 'Skills', parent: 'dashboard', requiresProject: false, public: false },
  profile: { component: ProfileScreen, title: 'Profile', parent: 'dashboard', requiresProject: false, public: false },
  achievements: { component: AchievementsScreen, title: 'Achievements', parent: 'dashboard', requiresProject: false, public: false },
  analytics: { component: AnalyticsScreen, title: 'Analytics', parent: 'dashboard', requiresProject: false, public: false },
  settings: { component: SettingsScreen, title: 'Settings', parent: 'dashboard', requiresProject: false, public: false },
  ai_tools: { component: AIToolsAdvisorScreen, title: 'AI Tool Finder', parent: 'dashboard', requiresProject: true, public: false },
  ai_copilot: { component: AICopilotScreen, title: 'Mentor AI Chat', parent: 'dashboard', requiresProject: true, public: false },
  ai_lab: { component: AIInnovationLabScreen, title: 'Mentor AI Lab', parent: 'dashboard', requiresProject: true, public: false },
  prompt_generator: { component: PromptGeneratorScreen, title: 'Prompt Studio', parent: 'dashboard', requiresProject: true, public: false },
  build_guide: { component: BuildGuideScreen, title: 'Build With DevMentor', parent: 'dashboard', requiresProject: true, public: false },
  roadmap: { component: RoadmapScreen, title: 'Development Roadmap', parent: 'dashboard', requiresProject: true, public: false },
  security: { component: SecurityScreen, title: 'Security Controls', parent: 'dashboard', requiresProject: true, public: false },
  testing: { component: TestingScreen, title: 'QA Execution', parent: 'dashboard', requiresProject: true, public: false },
  deployment: { component: DeploymentScreen, title: 'Release Pipeline', parent: 'dashboard', requiresProject: true, public: false },
  repository_health: { component: RepositoryHealthScreen, title: 'Repository Scanner', parent: 'dashboard', requiresProject: true, public: false },
  project_doctor: { component: ProjectDoctorScreen, title: 'Project Doctor', parent: 'dashboard', requiresProject: true, public: false },
  error_center: { component: ErrorCenterScreen, title: 'Error Center', parent: 'dashboard', requiresProject: false, public: false },
  feature_builder: { component: FeatureBuilderScreen, title: 'Feature Builder', parent: 'dashboard', requiresProject: true, public: false },
  vibe_workspace: { component: VibeWorkspaceScreen, title: 'Vibe Workspace', parent: 'dashboard', requiresProject: true, public: false },
  notifications: { component: NotificationsScreen, title: 'Notifications', parent: 'dashboard', requiresProject: false, public: false },
  whats_new: { component: WhatsNewScreen, title: "What's New", parent: 'notifications', requiresProject: false, public: false },
} satisfies Record<CanonicalScreenId, { component: React.ElementType; title: string; parent: ScreenId; requiresProject: boolean; public: boolean }>;

export function resolveScreenId(value: unknown): CanonicalScreenId | null {
  if (typeof value !== 'string') return null;
  if (Object.hasOwn(screenAliases, value)) return screenAliases[value as keyof typeof screenAliases];
  return Object.hasOwn(screenRegistry, value) ? value as CanonicalScreenId : null;
}

export const screenLabels = Object.fromEntries([...Object.entries(screenRegistry).map(([id, entry]) => [id, entry.title]), ...Object.entries(screenAliases).map(([id, target]) => [id, screenRegistry[target].title])]) as Record<ScreenId, string>;
