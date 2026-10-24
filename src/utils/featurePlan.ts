export interface FeaturePlan {
  feature: string;
  why: string;
  affectedAreas: string[];
  likelyFiles: string[];
  implementationSteps: string[];
  securityImpact: string;
  databaseImpact: string;
  testing: string[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  definitionOfDone: string;
  verification: string[];
}

export function parseFeaturePlan(answer: unknown): FeaturePlan {
  const error = 'Mentor AI returned an incomplete feature plan. Retry the request before accepting it.';
  if (typeof answer !== 'string') throw new Error(error);
  let value: unknown;
  try { value = JSON.parse(answer.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()); }
  catch { throw new Error(error); }
  if (!value || typeof value !== 'object') throw new Error(error);
  const plan = value as Record<string, unknown>;
  if (!['feature', 'why', 'securityImpact', 'databaseImpact', 'definitionOfDone'].every((key) => typeof plan[key] === 'string' && plan[key].trim())) throw new Error(error);
  if (!['affectedAreas', 'likelyFiles', 'implementationSteps', 'testing', 'verification'].every((key) => Array.isArray(plan[key]) && plan[key].every((item) => typeof item === 'string'))) throw new Error(error);
  if (!(plan.implementationSteps as string[]).length || !['Beginner', 'Intermediate', 'Advanced'].includes(String(plan.difficulty))) throw new Error(error);
  return plan as unknown as FeaturePlan;
}
