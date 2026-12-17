import type { CanonicalScreenId } from './screenRegistry';

export const workspaceModules = [
  { id: 'dashboard', label: 'Overview', screens: ['projects', 'project_overview'] },
  { id: 'architecture_spec', label: 'Blueprint', screens: ['specification', 'pages_planner', 'frontend_planner', 'backend_planner', 'database_planner', 'auth_planner', 'uiux_planner', 'ai_tools'] },
  { id: 'build_guide', label: 'Build', screens: ['roadmap', 'feature_builder', 'vibe_workspace', 'prompt_generator'] },
  { id: 'ai_copilot', label: 'Tavo AI', screens: ['ai_lab'] },
  { id: 'testing', label: 'Verify', screens: ['project_doctor', 'error_center', 'security', 'repository_health'] },
  { id: 'deployment', label: 'Launch', screens: ['maintenance'] },
] satisfies { id: CanonicalScreenId; label: string; screens: CanonicalScreenId[] }[];
