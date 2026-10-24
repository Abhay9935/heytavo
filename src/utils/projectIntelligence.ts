import { storage } from './browserStorage';
import type { Project, ScreenId } from '../types/blueprint';
import type { CourseProgressRecord, PracticeProgressRecord } from '../firebase/academyService';
import { readActivities } from './activityStore';

export type RecommendationSource = 'Error Center' | 'Repository Scanner' | 'QA Failure' | 'Roadmap' | 'Architecture' | 'Deployment' | 'Learning' | 'UX';

export interface NextActionRecommendation {
  title: string;
  why: string;
  where: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  effort: string;
  prerequisites: string[];
  definitionOfDone: string;
  verify: string;
  screen: ScreenId;
  source: RecommendationSource;
}

export interface SmartNotification {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'warning' | 'info' | 'success';
  screen: ScreenId;
}

export const qaStatusKey = (userId: string, projectId: string) => `devmentor_qa_status:${userId}:${projectId}`;
export const deploymentStatusKey = (userId: string, projectId: string) => `devmentor_deployment_checks:${userId}:${projectId}`;

export function readStatusMap<T>(key: string): Record<string, T> {
  try {
    const value = JSON.parse(storage.getItem(key) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function latestWorkspaceError(userId?: string | null, projectId?: string): { message: string; capturedAt?: string } | null {
  try {
    const raw = JSON.parse(storage.getItem('devmentor_last_screen_error') || 'null');
    if (!raw || typeof raw.message !== 'string' || raw.userId !== userId || raw.projectId !== projectId) return null;
    if (raw.capturedAt) {
      const ageMs = Date.now() - Date.parse(raw.capturedAt);
      if (Number.isFinite(ageMs) && ageMs > 12 * 60 * 60 * 1000) return null;
    }
    if (userId) {
      const resolved = JSON.parse(storage.getItem(`devmentor_resolved_errors:${userId}:${projectId || 'global'}`) || '[]');
      const syntheticId = `workspace:${raw.capturedAt || raw.message}`;
      if (Array.isArray(resolved) && resolved.includes(syntheticId)) return null;
    }
    return raw;
  } catch {
    return null;
  }
}

function highRepositoryFindings(report: any): any[] {
  return Array.isArray(report?.findings)
    ? report.findings.filter((finding: any) => finding?.severity === 'Critical' || finding?.severity === 'High')
    : [];
}

function unresolvedRecentError(userId?: string | null, projectId?: string) {
  if (!userId) return null;
  let resolved: string[] = [];
  try {
    const saved = JSON.parse(storage.getItem(`devmentor_resolved_errors:${userId}:${projectId || 'global'}`) || '[]');
    if (Array.isArray(saved)) resolved = saved;
  } catch {}
  return readActivities(userId, projectId, 100).find((event) =>
    event.type === 'error' &&
    event.severity === 'critical' &&
    !resolved.includes(event.id) &&
    Date.now() - Date.parse(event.createdAt) <= 12 * 60 * 60 * 1000
  ) || null;
}

export function deriveNextAction(params: {
  project: Project;
  userId?: string | null;
  repositoryReport?: any | null;
  courseProgress?: Record<string, CourseProgressRecord>;
  practiceProgress?: Record<string, PracticeProgressRecord>;
}): NextActionRecommendation {
  const { project, userId, repositoryReport } = params;
  const recordedError = unresolvedRecentError(userId, project.id);
  const lastError = latestWorkspaceError(userId, project.id);
  if (recordedError || lastError) {
    return {
      title: 'Resolve the latest application error',
      why: recordedError?.detail || lastError?.message || 'DevMentor recorded an application error. Blocking errors take priority before new feature work.',
      where: 'Mentor AI Lab → Error Decoder',
      difficulty: 'Medium', effort: '10–30 min', prerequisites: ['Copy the exact error message and reproduction steps'],
      definitionOfDone: 'The error no longer reproduces and the affected screen loads normally.',
      verify: 'Repeat the exact action that previously failed and confirm there is no new error.',
      screen: 'ai_lab', source: 'Error Center',
    };
  }

  const serious = highRepositoryFindings(repositoryReport);
  if (serious.length) {
    const finding = serious[0];
    return {
      title: `Review ${String(finding.severity).toLowerCase()} repository finding`,
      why: finding.problem || finding.impact || 'The latest repository scan contains a high-priority issue.',
      where: finding.path ? `${finding.path}${finding.line ? `:${finding.line}` : ''}` : 'Repository Scanner',
      difficulty: String(finding.effort || '').toLowerCase().includes('high') ? 'Hard' : 'Medium',
      effort: finding.effort || '20–45 min', prerequisites: ['Open the latest repository finding', 'Understand the recommendation before editing code'],
      definitionOfDone: finding.recommendation || 'The issue is corrected without breaking the affected workflow.',
      verify: 'Run a new repository scan and confirm this finding is gone or reduced.',
      screen: 'repository_health', source: 'Repository Scanner',
    };
  }

  if (userId) {
    const qa = readStatusMap<'todo' | 'passed' | 'failed'>(qaStatusKey(userId, project.id));
    const failedId = Object.keys(qa).find((id) => qa[id] === 'failed');
    if (failedId) {
      const test = project.blueprint.testing.find((item) => item.id === failedId);
      return {
        title: `Fix failed QA scenario${test ? `: ${test.title}` : ''}`,
        why: 'A recorded QA scenario is failing, so shipping new work before fixing it would increase regression risk.',
        where: 'QA Execution', difficulty: 'Medium', effort: '15–45 min', prerequisites: ['Reproduce the failed scenario'],
        definitionOfDone: test?.expectedResult || 'The failing scenario passes with the expected behavior.',
        verify: 'Re-run the scenario and mark it passed only after observing the expected result.',
        screen: 'testing', source: 'QA Failure',
      };
    }
  }

  const incompleteTask = project.blueprint.roadmap.flatMap((phase) => phase.tasks.map((task) => ({ phase, task }))).find(({ task }) => !task.completed);
  if (incompleteTask) {
    return {
      title: incompleteTask.task.title,
      why: `This is the next unfinished task in ${incompleteTask.phase.phaseName}.`,
      where: 'Development Roadmap', difficulty: incompleteTask.task.estimatedHours >= 4 ? 'Hard' : incompleteTask.task.estimatedHours >= 2 ? 'Medium' : 'Easy',
      effort: `~${incompleteTask.task.estimatedHours}h`, prerequisites: ['Review the task deliverable and beginner pitfall'],
      definitionOfDone: incompleteTask.task.deliverable,
      verify: 'Complete the deliverable, test the affected workflow, then mark the roadmap task done.',
      screen: 'roadmap', source: 'Roadmap',
    };
  }

  const architectureMissing = project.blueprint.pages.length === 0 || project.blueprint.frontend.componentTree.length === 0 || project.blueprint.database.tables.length === 0;
  if (architectureMissing) {
    return {
      title: 'Complete the missing architecture specification',
      why: 'The current blueprint is missing one or more core architecture sections required to guide implementation.',
      where: 'Architecture Hub', difficulty: 'Medium', effort: '20–40 min', prerequisites: ['Clarify the project core workflow'],
      definitionOfDone: 'Pages, frontend boundaries, backend/data model, and access decisions are explicit enough to implement.',
      verify: 'Open Architecture Hub and confirm the specification completeness checks are ready.',
      screen: 'architecture_spec', source: 'Architecture',
    };
  }

  if (userId) {
    const checks = readStatusMap<boolean>(deploymentStatusKey(userId, project.id));
    const total = project.blueprint.deployment.preLaunchChecklist.length;
    const done = Object.values(checks).filter(Boolean).length;
    if (total && done < total) {
      return {
        title: 'Work through the production launch checklist',
        why: `${total - done} documented launch checks are still unverified.`,
        where: 'Release Pipeline', difficulty: 'Medium', effort: '20–60 min', prerequisites: ['Stable core workflow', 'No known blocking QA failures'],
        definitionOfDone: 'Every documented launch gate is explicitly verified.',
        verify: 'Confirm all checklist items are checked and perform a final production smoke test.',
        screen: 'deployment', source: 'Deployment',
      };
    }
  }

  const completedLessons = Object.values(params.courseProgress || {}).filter((item) => item.completed).length;
  if (completedLessons === 0) {
    return {
      title: 'Complete one project-relevant learning lesson',
      why: 'There is no recorded completed learning activity yet, so a short foundation lesson can reduce trial-and-error during implementation.',
      where: 'Learning Universe', difficulty: 'Easy', effort: '10–20 min', prerequisites: [],
      definitionOfDone: 'Complete one lesson relevant to the stack or current project blocker.',
      verify: 'Return to the project and explain or apply one concept from the lesson.',
      screen: 'learn', source: 'Learning',
    };
  }

  return {
    title: 'Review the current UX for one concrete improvement',
    why: 'No stronger blocker is currently supported by recorded project evidence.',
    where: 'UI/UX System', difficulty: 'Easy', effort: '15–30 min', prerequisites: ['Choose one real user flow'],
    definitionOfDone: 'One usability, responsive, or accessibility improvement is implemented and verified.',
    verify: 'Test the same flow on desktop and mobile, including keyboard interaction where relevant.',
    screen: 'uiux_planner', source: 'UX',
  };
}

export function deriveNotifications(params: { project: Project; userId?: string | null; repositoryReport?: any | null }): SmartNotification[] {
  const { project, userId, repositoryReport } = params;
  const items: SmartNotification[] = [];
  const activeError = unresolvedRecentError(userId, project.id);
  if (activeError) items.push({ id:`error:${activeError.id}`, title:'Unresolved application error', description:activeError.detail || activeError.title, severity:'critical', screen:'error_center' });
  const serious = highRepositoryFindings(repositoryReport);
  serious.slice(0, 3).forEach((finding: any, index: number) => items.push({
    id: `repo:${finding.id || index}`,
    title: `${finding.severity} repository finding`,
    description: finding.title || finding.problem || 'Review the latest repository finding.',
    severity: finding.severity === 'Critical' ? 'critical' : 'warning',
    screen: 'repository_health',
  }));

  if (userId) {
    const qa = readStatusMap<'todo' | 'passed' | 'failed'>(qaStatusKey(userId, project.id));
    const failed = Object.entries(qa).filter(([, status]) => status === 'failed');
    if (failed.length) items.push({ id: 'qa:failed', title: `${failed.length} QA scenario${failed.length === 1 ? '' : 's'} failing`, description: 'Fix failed scenarios before treating the build as release-ready.', severity: 'critical', screen: 'testing' });

    const checks = readStatusMap<boolean>(deploymentStatusKey(userId, project.id));
    const total = project.blueprint.deployment.preLaunchChecklist.length;
    const done = Object.values(checks).filter(Boolean).length;
    if (total && done < total) items.push({ id: 'deployment:incomplete', title: 'Release checklist incomplete', description: `${total - done} launch gate${total - done === 1 ? '' : 's'} still need verification.`, severity: 'info', screen: 'deployment' });
  }

  if (!repositoryReport) items.push({ id: 'repo:missing', title: 'Repository has not been scanned', description: 'Connect and scan the repository when you have code worth reviewing.', severity: 'info', screen: 'repository_health' });

  return items.slice(0, 6);
}
