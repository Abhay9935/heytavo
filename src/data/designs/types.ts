export type DesignDimension = "2D" | "3D" | "Futuristic";
export interface DesignDomain {
  id: string;
  name: string;
  category: string;
  audience: string;
  goal: string;
  entities: string[];
  actions: string[];
  data: string[];
  states: string[];
  mobile: string;
}
export interface LayoutPattern {
  id: string;
  name: string;
  dimension: DesignDimension;
  style: string;
  regions: string[];
  hierarchy: string;
  interaction: string;
  animation: string;
  colors: string[];
  typography: string;
  spacing: string;
  difficulty: "Easy" | "Medium" | "Hard";
}
export interface DesignConcept {
  id: string;
  title: string;
  category: string;
  style: string;
  dimension: DesignDimension;
  description: string;
  difficulty: LayoutPattern["difficulty"];
  bestFor: string;
  technologies: string[];
  tags: string[];
  responsive: boolean;
  darkModeSupported: boolean;
  animationType: string;
  domain: DesignDomain;
  pattern: LayoutPattern;
  components: string[];
  source: string;
  license: string;
  licenseUrl: string;
}
export interface DesignLearningLesson {
  id: string;
  title: string;
  concept: string;
  why: string;
  example: string;
  exercise: string;
  acceptance: string[];
}
export interface DesignChallenge {
  id: string;
  title: string;
  difficulty: LayoutPattern["difficulty"];
  brief: string;
  deliverables: string[];
  acceptance: string[];
  topic: string;
}
export interface DesignWorkspaceState {
  version: 1;
  savedDesigns: string[];
  favoriteDesigns: string[];
  collections: Array<{ id: string; name: string; designIds: string[] }>;
  designLessonsCompleted: string[];
  designChallengesCompleted: string[];
  activityDates: string[];
  lastDesign?: string;
  lastChallenge?: string;
}
