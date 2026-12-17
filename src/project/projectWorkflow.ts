import type { Project } from '../types/blueprint';
import { isIntakePlan } from '../components/discovery/projectIntake';
import { getProductPlan } from './productPlan';
import { readJourney, projectLink, type Milestone } from './projectJourney';
import type { projectEvidence } from './projectEvidence';
import type { BuildTask } from '../types/projectRequirements';

export type WorkflowStep = {
  id: string;
  stage: string;
  title: string;
  guidance: string[];
  checks: string[];
  done: boolean;
  blocker?: string;
  href: string;
  action: string;
  task?: BuildTask;
  milestone?: Milestone;
};

export function projectWorkflow(project: Project, evidence: ReturnType<typeof projectEvidence>) {
  const plan = getProductPlan(project);
  const state = readJourney(project);
  const r = plan.requirements;
  const intake = project.blueprint.geminiData?.discovery?.intake;
  const facts = isIntakePlan(intake) ? intake.facts : undefined;
  const tool = state.buildTool?.name || plan.decisions.find(d => d.category === 'coding')?.selected.name || 'your coding tool';
  const host = plan.decisions.find(d => d.category === 'deployment')?.selected.name || project.blueprint.deployment.primaryPlatform?.name;
  const steps: WorkflowStep[] = [];
  const pending = evidence.decisions[0];
  steps.push({
    id: 'scope', stage: 'Scope', title: r.primaryGoal || project.title,
    guidance: [
      'Confirm who will use it — ' + r.targetUsers.join(', '),
      'Build first — ' + (r.mustHaveFeatures.map(f => f.name).join(' · ') || 'Choose one feature in the blueprint.'),
      ...(facts?.journey ? ['Walk through the agreed path — ' + facts.journey] : []),
      ...(facts?.constraints ? ['Stay within these limits — ' + facts.constraints] : []),
      ...r.futureFeatures.slice(0, 3).map(f => 'Save for later — ' + f.name),
    ],
    checks: pending ? evidence.decisions.map(d => d.text) : ['Review the agreed actions and access rules before you start.'],
    done: !pending && r.mustHaveFeatures.length > 0, href: projectLink(project, 'architecture_spec', pending?.id), action: pending ? 'Review decisions' : 'View blueprint',
  });
  const technical = (task: BuildTask) => {
    steps.push({
      id: 'task-' + task.id, stage: task.phase, title: task.title,
      guidance: Array.from(new Set([task.goal, ...task.implementation])).filter(Boolean),
      checks: task.tests.length ? task.tests : task.expectedResult,
      done: task.completed, href: projectLink(project, 'build_guide', task.id), action: 'Open guided task', task,
    });
  };
  const tasks = plan.tasks.filter(t => !evidence.items.some(m => t.id === 'product_' + m.featureId));
  const review = (task: BuildTask) => ['testing','security','deployment'].includes(task.phase);
  tasks.filter(t => !review(t)).forEach(technical);
  for (const item of evidence.items) {
    const attempt = state.attempts[item.id]?.at(-1);
    const completed = evidence.complete.some(m => m.id === item.id);
    const feature = plan.features.find(f => f.id === item.featureId);
    const blocked = attempt?.status === 'untested';
    const retry = attempt && !completed;
    const split = evidence.items.some(m => m.featureId === item.featureId && m.id !== item.id);
    steps.push({
      id: 'feature-' + item.id, stage: retry ? blocked ? 'Unblock' : 'Repair' : 'Feature', title: item.title,
      guidance: Array.from(new Set([
        item.result, retry ? blocked ? 'Prepare what was missing before running the check.' : 'Reproduce your last result and make one focused change in ' + tool + '.' : 'Use the milestone prompt in ' + tool + '.',
        ...(!split && feature ? [feature.frontend, feature.backend, feature.database] : []),
        item.next,
      ])).filter(Boolean),
      checks: item.checks, done: completed, blocker: retry ? attempt.outcome : undefined,
      href: projectLink(project, 'roadmap', item.id), action: retry ? 'Record a retest' : 'Record result', milestone: item,
    });
  }
  tasks.filter(t => review(t) && t.phase !== 'deployment').forEach(technical);
  const test = evidence.failures[0];
  steps.push({
    id: 'test', stage: 'Test', title: test ? 'Retest ' + test.title : 'Verify the release for ' + project.title,
    guidance: [
      'Run these scenarios with sample data and record what happened in the test queue.',
      ...(facts?.journey ? ['Follow the main path — ' + facts.journey] : []),
      ...(facts?.exceptions ? ['Repeat with the agreed exception — ' + facts.exceptions] : []),
      ...(facts?.success ? ['Verify the release goal — ' + facts.success] : []),
      ...(test?.steps || []),
    ],
    checks: test ? [test.expectedResult] : evidence.tests.map(t => t.title + ' — ' + t.expectedResult),
    done: !!evidence.tests.length && evidence.tests.length === evidence.passed,
    blocker: test && 'Marked failed · ' + test.title,
    href: projectLink(project, 'testing', test?.id || 'workspace'), action: 'Open test queue',
  });
  tasks.filter(t => t.phase === 'deployment').forEach(technical);
  steps.push({
    id: 'launch', stage: 'Launch', title: 'Check ' + project.title + (host ? ' on ' + host : ' before launch'),
    guidance: ['Save a rollback version. Finish the launch checklist before publishing with your host.',
      'In a fresh session on the live site, repeat the first check — ' + (evidence.items[0]?.checks[0] || r.primaryGoal)],
    checks: evidence.checklist, done: !!evidence.checklist.length && evidence.done === evidence.checklist.length,
    href: projectLink(project, 'deployment', 'workspace'), action: 'Launch checklist',
  });
  const issue = evidence.issues.at(-1);
  steps.push({
    id: 'maintain', stage: 'Maintain', title: 'Follow up on ' + project.title,
    guidance: ['Record the release and rollback version. Track any regressions, then document the fix and the result of the rerun.'],
    checks: evidence.items.map(m => m.checks[0]).filter(Boolean), done: false,
    blocker: issue?.note, href: projectLink(project, 'maintenance'), action: 'Open maintenance log',
  });
  const current = (issue && steps.at(-1)) || steps.find(s => s.blocker) || steps.find(s => !s.done)!;
  return { steps, current, tool, plan };
}
