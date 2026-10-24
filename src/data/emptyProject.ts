import type { Blueprint, Project } from '../types/blueprint.ts';

/**
 * Structurally valid empty project used only to keep shared navigation/header
 * components safe when an authenticated user has not created a project yet.
 * It intentionally contains no demo metrics, fake architecture, or sample state.
 */
export const EMPTY_PROJECT_ID = '__devmentor_no_project__';

export function createEmptyBlueprint(summary = ''): Blueprint {
  return {
    overview: {
      tagline: '',
      summary,
      targetUser: '',
      complexityScore: 'Beginner-Friendly',
      estimatedDevDays: 0,
      recommendedStack: { frontend: '', backend: '', database: '', styling: '', auth: '' },
      keyArchitectureHighlights: [],
      mentorNoteForBeginner: '',
    },
    pages: [],
    frontend: {
      recommendedFramework: '',
      rationale: '',
      stateManagementTool: '',
      stateRationale: '',
      folderStructure: [],
      componentTree: [],
      starterHooks: [],
    },
    backend: {
      architectureType: 'Serverless Route Handlers',
      backendFramework: '',
      authStrategy: '',
      corsPolicy: '',
      endpoints: [],
      businessLogicServices: [],
    },
    database: {
      databaseEngine: 'Firebase Firestore',
      databaseRationale: '',
      tables: [],
      relationships: [],
      sqlSchemaPreview: '',
    },
    authentication: undefined,
    uiux: {
      colorPalette: [],
      typography: { headingFont: '', bodyFont: '', codeFont: '', scaleNotes: '' },
      designRulesForBeginners: [],
      accessibilityChecklist: [],
    },
    aiTools: [],
    promptGenerator: [],
    roadmap: [],
    security: [],
    testing: [],
    deployment: {
      primaryPlatform: { id: '', name: '', category: 'Frontend', recommendedTier: '', cost: '', setupSteps: [], envVarsRequired: [], bestPractices: [] },
      databasePlatform: { id: '', name: '', category: 'Database', recommendedTier: '', cost: '', setupSteps: [], envVarsRequired: [], bestPractices: [] },
      domainAndDnsGuide: [],
      preLaunchChecklist: [],
    },
    geminiData: null,
  };
}

export const EMPTY_PROJECT: Project = {
  id: EMPTY_PROJECT_ID,
  title: 'No project selected',
  appIdea: '',
  experienceLevel: 'junior_coder',
  targetPlatform: 'web_app',
  techStackPreference: 'react_vite_tailwind',
  createdAt: '',
  status: 'active',
  archived: false,
  blueprint: createEmptyBlueprint(),
};

export const isRealProject = (project?: Project | null) => Boolean(project && typeof project.id === 'string' && project.id.trim() && project.id !== EMPTY_PROJECT_ID);
