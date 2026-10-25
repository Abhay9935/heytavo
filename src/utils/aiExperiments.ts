import type { Project, RoadmapTask } from '../types/blueprint';
import { createClientUuid } from './clientId';

export const experimentTypes = ['Feature generation', 'Architecture review', 'Bug diagnosis', 'Code improvement', 'UI critique', 'API design', 'Database design', 'Security review', 'Test generation', 'Performance optimization'] as const;
export const evaluationCriteria = ['Correctness', 'Usefulness', 'Clarity', 'Completeness', 'Safety', 'Relevance'] as const;
export interface AiExperiment {
  id: string; projectId: string; name: string; goal: string; taskType: string;
  prompt: string; promptB: string; expectedOutput: string; constraints: string; testInput: string;
  outputA: string; outputB: string; createdAt: string; updatedAt: string;
  scoresA: Record<string, number>; scoresB: Record<string, number>; notes: string;
}
export function newExperiment(projectId: string): AiExperiment {
  const now = new Date().toISOString();
  return { id: createClientUuid(), projectId, name: '', goal: '', taskType: experimentTypes[0], prompt: '', promptB: '', expectedOutput: '', constraints: '', testInput: '', outputA: '', outputB: '', createdAt: now, updatedAt: now, scoresA: {}, scoresB: {}, notes: '' };
}
const string = (value: unknown, limit = 2000) => typeof value === 'string' ? value.slice(0, limit) : '';
const scores = (value: unknown): Record<string, number> => Object.fromEntries(evaluationCriteria.flatMap((key) => {
  const score = value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
  return typeof score === 'number' && Number.isInteger(score) && score >= 1 && score <= 5 ? [[key, score]] : [];
}));
/** Keep bounded history well below Firestore's document-size limit. */
export function cleanExperiments(value: unknown, projectId: string): AiExperiment[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const rows = value.flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    if (!row.id || typeof row.id !== 'string' || row.projectId !== projectId) return [];
    const id = string(row.id, 100);
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ id: string(row.id, 100), projectId, name: string(row.name, 120), goal: string(row.goal), taskType: string(row.taskType, 100), prompt: string(row.prompt, 4000), promptB: string(row.promptB, 4000), expectedOutput: string(row.expectedOutput), constraints: string(row.constraints), testInput: string(row.testInput, 4000), outputA: string(row.outputA, 12000), outputB: string(row.outputB, 12000), createdAt: string(row.createdAt, 40), updatedAt: string(row.updatedAt, 40), scoresA: scores(row.scoresA), scoresB: scores(row.scoresB), notes: string(row.notes) }];
  }).slice(0, 10);
  // UTF-8 can use several bytes per character. Leave room for QA/resolution
  // state in the same Firestore document, even for large multilingual results.
  let bytes = 0;
  return rows.filter((row) => {
    const size = new TextEncoder().encode(JSON.stringify(row)).byteLength;
    if (bytes + size > 512000) return false;
    bytes += size;
    return true;
  });
}
export function experimentMessage(experiment: AiExperiment, variant: 'A' | 'B') {
  return `Run a ${experiment.taskType} experiment for this existing project. Do not claim to edit files or execute tests.\nGoal: ${experiment.goal}\nExpected output: ${experiment.expectedOutput}\nConstraints: ${experiment.constraints}\nTest input:\n${experiment.testInput}\n\nPrompt ${variant}:\n${variant === 'A' ? experiment.prompt : experiment.promptB}`;
}
export function addExperimentTask(project: Project, experiment: AiExperiment, result: string): Project {
  const id = `lab_${experiment.id}`;
  if (project.blueprint.roadmap.some((phase) => phase.tasks.some((task) => task.id === id))) return project;
  const task: RoadmapTask = { id, title: experiment.name || experiment.goal.slice(0, 100) || 'Review AI experiment', description: result.slice(0, 12000), estimatedHours: 1, completed: false, criticalBeginnerPitfall: 'Review generated suggestions and verify them before production use.', deliverable: experiment.expectedOutput || experiment.goal, definitionOfDone: experiment.expectedOutput || 'Review, implement, and verify the experiment result.', verificationMethod: experiment.testInput || 'Run project tests and inspect the result.', relatedScreen: 'ai_lab', source: 'Mentor AI' };
  const phase = project.blueprint.roadmap.find((row) => row.id === 'ai_lab_work');
  const roadmap = phase ? project.blueprint.roadmap.map((row) => row.id === phase.id ? { ...row, tasks: [...row.tasks, task], estimatedHoursTotal: row.estimatedHoursTotal + 1 } : row) : [...project.blueprint.roadmap, { id: 'ai_lab_work', phaseNumber: Math.max(0, ...project.blueprint.roadmap.map((row) => row.phaseNumber)) + 1, phaseName: 'Accepted AI Experiments', summary: 'Experiment results explicitly accepted for review and implementation.', estimatedHoursTotal: 1, tasks: [task] }];
  return { ...project, blueprint: { ...project.blueprint, roadmap } };
}
