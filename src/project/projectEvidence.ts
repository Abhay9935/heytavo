import type { Project, TestCaseItem } from '../types/blueprint';
import { currentMilestone, milestoneList, milestoneStatus, openDecisions, readJourney, type MaintenanceEntry } from './projectJourney';

export function projectTests(project: Project): TestCaseItem[] {
  const generated = milestoneList(project).map((item): TestCaseItem => {
    // Version the test identity so changing the assertion invalidates old results.
    const spec = [item.id, item.result, ...item.checks].join('\n');
    let id = 2166136261;
    for (const char of spec) id = Math.imul(id ^ char.charCodeAt(0), 16777619);
    return {
      id: 'milestone_' + (id >>> 0).toString(36),
      title: 'Check ' + item.title,
      type: 'Manual Smoke Test',
      steps: ['Use sample data in a test workspace.', ...item.checks],
      expectedResult: item.result,
    };
  });
  return [...generated, ...project.blueprint.testing];
}

export function activeIssues(entries: MaintenanceEntry[]) {
  const closed = new Set(entries.filter(e => e.kind === 'resolved').map(e => e.id));
  return entries.filter(e => e.kind === 'issue' && !closed.has(e.id));
}

export function projectEvidence(project: Project, qa: Record<string, unknown>, deployment: Record<string, unknown>) {
  const state = readJourney(project);
  const items = milestoneList(project);
  const complete = items.filter(item => ['verified', 'previously completed'].includes(milestoneStatus(state, item)));
  const active = currentMilestone(project);
  const attempt = active && state.attempts[active.id]?.at(-1);
  const decisions = openDecisions(project);
  const issues = activeIssues(state.maintenance || []);
  const tests = projectTests(project);
  const failures = tests.filter(test => qa[test.id] === 'failed');
  const passed = tests.filter(test => qa[test.id] === 'passed').length;
  const checklist = project.blueprint.deployment.preLaunchChecklist;
  const done = checklist.filter((_, index) => deployment[index] === true).length;
  const pending = tests.length - passed - failures.length;
  return { items, complete, active, attempt, decisions, issues, tests, failures, passed, pending, checklist, done };
}
