import { parseFeatureWorkspace } from "../features/planning/featureDiscovery";
import { isProductPlan } from '../project/validateProductPlan.ts';
import type { Blueprint, ComponentNode, Project } from '../types/blueprint.ts';
import { createEmptyBlueprint, EMPTY_PROJECT, EMPTY_PROJECT_ID } from '../data/emptyProject.ts';

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

// A schema template supplies types, not content. Missing lists remain empty;
// legacy/partially saved blueprints never acquire invented project features.
function clean<T>(shape: T, value: unknown): T {
  if (Array.isArray(shape)) {
    if (!Array.isArray(value)) return [] as T;
    const item = shape[0];
    const rows = value.filter((entry) => typeof entry === typeof item && entry !== null && !Array.isArray(entry));
    const seen = new Set<string>();
    return rows.map((entry, index) => {
      const normalized = clean(item, entry);
      if (normalized && typeof normalized === 'object' && 'id' in normalized) {
        let id = String(normalized.id || `item_${index + 1}`);
        const base = id; let suffix = index + 1;
        while (seen.has(id)) id = `${base}_${suffix++}`;
        seen.add(id);
        return { ...normalized, id };
      }
      return normalized;
    }) as T;
  }
  if (shape && typeof shape === 'object') {
    const raw = object(value);
    return { ...raw, ...Object.fromEntries(Object.entries(shape).map(([key, fallback]) => [key, clean(fallback, raw[key])])) } as T;
  }
  if (typeof shape === 'number') return (typeof value === 'number' && Number.isFinite(value) ? value : shape) as T;
  return (typeof value === typeof shape ? value : shape) as T;
}

const platform = { id: '', name: '', category: 'Frontend', recommendedTier: '', cost: '', setupSteps: [''], envVarsRequired: [''], bestPractices: [''] };
const blueprintShape = {
  ...createEmptyBlueprint(),
  overview: { ...createEmptyBlueprint().overview, keyArchitectureHighlights: [''] },
  pages: [{ id: '', name: '', path: '', type: 'public', purpose: '', userGoal: '', keyComponents: [''], dataNeeded: [''], actionsAvailable: [''], beginnerTrap: '', wireframeHints: [''] }],
  frontend: { ...createEmptyBlueprint().frontend, folderStructure: [''], componentTree: [{ id: '', name: '', type: 'widget', description: '' }], starterHooks: [{ name: '', purpose: '' }] },
  backend: { ...createEmptyBlueprint().backend, endpoints: [{ id: '', method: 'GET', path: '', summary: '', authRequired: false, requestPayload: '', responsePayload: '', commonErrors: [''] }], businessLogicServices: [{ name: '', responsibility: '' }] },
  database: { ...createEmptyBlueprint().database, tables: [{ id: '', name: '', description: '', fields: [{ name: '', type: '', description: '' }], sampleRow: {} }], relationships: [{ fromTable: '', fromField: '', toTable: '', toField: '', type: '1:N' }] },
  uiux: { ...createEmptyBlueprint().uiux, colorPalette: [{ role: '', hex: '', label: '', tailwindClass: '', usage: '' }], designRulesForBeginners: [''], accessibilityChecklist: [''] },
  aiTools: [{ id: '', name: '', category: 'code_editor', badge: '', bestFor: '', beginnerFriendliness: 1, pricingInfo: '', howToStart: [''], beginnerPromptTips: '', recommendedWorkflowOrder: 0 }],
  promptGenerator: [{ id: '', category: 'Project Scaffolding', targetTool: '', title: '', contextSummary: '', promptContent: '' }],
  roadmap: [{ id: '', phaseNumber: 0, phaseName: '', summary: '', estimatedHoursTotal: 0, tasks: [{ id: '', title: '', description: '', estimatedHours: 0, completed: false, criticalBeginnerPitfall: '', deliverable: '', dependencies: [''] }] }],
  security: [{ id: '', category: 'Authentication', title: '', doThis: '', neverDoThis: '', codeGood: '', codeBad: '', explanation: '' }],
  testing: [{ id: '', title: '', type: 'Manual Smoke Test', steps: [''], expectedResult: '', codeSample: '' }],
  deployment: { primaryPlatform: platform, databasePlatform: platform, domainAndDnsGuide: [''], preLaunchChecklist: [''] },
};

function cleanComponents(value: unknown, level = 0): ComponentNode[] {
  if (level > 30) return [];
  const rows = clean(blueprintShape.frontend.componentTree, value) as ComponentNode[];
  return rows.map((row) => ({ ...row, children: cleanComponents(row.children, level + 1) }));
}

export function normalizeProject(value: unknown, userId?: string): Project | null {
  const raw = object(value);
  if (typeof raw.id !== 'string' || !raw.id || raw.id === EMPTY_PROJECT_ID || !raw.blueprint || typeof raw.blueprint !== 'object') return null;
  if (userId && raw.ownerId && raw.ownerId !== userId) return null;
  const blueprint = clean(blueprintShape, raw.blueprint) as Blueprint;
  blueprint.frontend.componentTree = cleanComponents(blueprint.frontend.componentTree);
  if (blueprint.featureWorkspace) blueprint.featureWorkspace = parseFeatureWorkspace(blueprint.featureWorkspace);
  blueprint.productPlan = isProductPlan(blueprint.productPlan) ? blueprint.productPlan : undefined;
  if(blueprint.productPlan){const completion=new Map(blueprint.roadmap.flatMap(phase=>phase.tasks.map(task=>[task.id,task.completed] as const)));blueprint.productPlan={...blueprint.productPlan,tasks:blueprint.productPlan.tasks.map(task=>completion.has(task.id)?{...task,completed:completion.get(task.id)!}:task)};}
  const auth = object(object(raw.blueprint).authentication);
  blueprint.authentication = Object.keys(auth).length ? clean({ needed: Boolean(raw.needsLogin), methods: [''], userRoles: [''], protectedPages: [''] }, auth) : undefined;
  const guidance = object(object(raw.blueprint).buildGuidance);
  // Invalid historical guidance can be regenerated from the real blueprint by
  // BuildGuideScreen. Do not let a partial v3 record bypass its regeneration.
  const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');
  const slice = object(guidance.firstVerticalSlice);
  const validGuidance = Array.isArray(guidance.phases) && guidance.phases.length > 0 && guidance.phases.every((phase) => {
    const p = object(phase);
    return typeof p.id === 'string' && typeof p.title === 'string' && Array.isArray(p.steps) && p.steps.every((step) => {
      const s = object(step);
      const tool = object(s.recommendedTool);
      return ['where', 'how', 'expectedResult', 'afterAiGeneratesIt', 'verification'].every((key) => strings(s[key])) &&
        Array.isArray(s.troubleshooting) && s.troubleshooting.every((row) => typeof object(row).problem === 'string' && typeof object(row).fix === 'string') &&
        ['name', 'bestFor', 'reason', 'whereToUse'].every((key) => typeof tool[key] === 'string') && strings(tool.inputRequired) && strings(tool.expectedOutput) &&
        typeof s.prompt === 'string' && typeof s.title === 'string';
    });
  });
  blueprint.buildGuidance = validGuidance && strings(guidance.buildOrder) && strings(slice.flow) && strings(slice.verification) && typeof slice.title === 'string' && Array.isArray(guidance.environmentVariables) && guidance.environmentVariables.every((row) => ['name','scope','purpose'].every((key) => typeof object(row)[key] === 'string')) ? guidance as unknown as Blueprint['buildGuidance'] : undefined;
  const gemini = object(blueprint.geminiData);
  blueprint.geminiData = Object.keys(gemini).length ? { ...gemini, frontend: { ...object(gemini.frontend), validation: clean([''], object(gemini.frontend).validation) }, uiux: { ...object(gemini.uiux), responsiveRequirements: clean([''], object(gemini.uiux).responsiveRequirements) } } : null;
  return { ...raw, ...clean({ ...EMPTY_PROJECT, title: 'Untitled project', blueprint: undefined }, raw), id: raw.id, ownerId: userId || (typeof raw.ownerId === 'string' ? raw.ownerId : undefined), blueprint } as Project;
}

export function normalizeProjects(value: unknown, userId?: string): Project[] {
  if (!Array.isArray(value)) return [];
  const projects = value.map((item) => normalizeProject(item, userId)).filter((item): item is Project => Boolean(item));
  return [...new Map(projects.map((project) => [project.id, project])).values()];
}
