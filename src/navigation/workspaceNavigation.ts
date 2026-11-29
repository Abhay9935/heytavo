import type { CanonicalScreenId } from './screenRegistry';

export const workspaceModules = [
  { id: 'dashboard', screens: [] },
  { id: 'projects', screens: ['project_overview', 'build_guide', 'vibe_workspace', 'feature_builder', 'project_doctor', 'error_center'] },
  { id: 'architecture_spec', screens: ['specification', 'pages_planner', 'frontend_planner', 'backend_planner', 'database_planner', 'auth_planner', 'uiux_planner', 'ai_tools'] },
  { id: 'ai_copilot', screens: ['ai_lab', 'prompt_generator'] },
  { id: 'roadmap', screens: ['testing'] },
  { id: 'deployment', screens: ['security', 'repository_health'] },
] satisfies { id: CanonicalScreenId; screens: CanonicalScreenId[] }[];
