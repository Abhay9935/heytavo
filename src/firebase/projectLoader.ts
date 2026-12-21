import { decodeBlueprint } from './blueprintDocument';
import { collection, getDocsFromServer, query, where, Timestamp, type Firestore } from 'firebase/firestore';
import type { Project } from '../types/blueprint';
import { createEmptyBlueprint } from '../data/emptyProject';
import { normalizeProject } from '../utils/normalizeProject';

type ProjectCollection = 'projects' | 'blueprints';

export class ProjectLoadError extends Error {
  readonly code: string;
  constructor(readonly collectionName: ProjectCollection, cause: unknown) {
    const code = cause && typeof cause === 'object' && 'code' in cause ? String(cause.code) : 'unknown';
    const reason = code === 'permission-denied'
      ? `Firestore denied access to ${collectionName}. Check that the deployed database rules allow this signed-in account to read its ownerId records.`
      : code === 'unavailable'
        ? `Cloud ${collectionName} are temporarily unreachable. Check your connection and retry.`
        : `Cloud ${collectionName} could not be loaded. Retry to reconnect.`;
    super(reason, { cause });
    this.name = 'ProjectLoadError';
    this.code = code;
  }
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const dateString = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : typeof value === 'string' ? value : '';

async function ownedDocuments(db: Firestore, name: ProjectCollection, userId: string) {
  try { return await getDocsFromServer(query(collection(db, name), where('ownerId', '==', userId))); }
  catch (error) { throw new ProjectLoadError(name, error); }
}

/** Read only owner-authorized records. A missing blueprint must not reject every
 * project: Firestore getDoc on a nonexistent owner-protected document is denied
 * before callers can inspect exists(). An ownership query avoids that read. */
export async function loadOwnedProjects(
  db: Firestore,
  userId: string,
  loadProgress: (userId: string, projectId: string) => Promise<Record<string, boolean>> = async () => ({}),
): Promise<Project[]> {
  const projectDocs = await ownedDocuments(db, 'projects', userId);
  if (projectDocs.empty) return [];
  const blueprintDocs = await ownedDocuments(db, 'blueprints', userId);
  const byDocumentId = new Map(blueprintDocs.docs.map((item) => [item.id, item.data()]));
  const byProjectId = new Map(blueprintDocs.docs.flatMap((item) => {
    const data = item.data();
    return typeof data.projectId === 'string' ? [[data.projectId, data] as const] : [];
  }));
  const projects: Project[] = [];
  for (const snapshot of projectDocs.docs) {
    const data = snapshot.data();
    const stored = byDocumentId.get(`bp_${snapshot.id}`) || byProjectId.get(snapshot.id);
    // Keep a damaged record isolated so other owned projects still open.
    const savedBlueprint = stored ? await decodeBlueprint(stored).catch(() => undefined) : undefined;
    const blueprint = savedBlueprint || createEmptyBlueprint(typeof data.idea === 'string' ? data.idea : '');
    const progress = savedBlueprint ? await loadProgress(userId, snapshot.id) : {};
    const rawRoadmap: unknown = blueprint.roadmap;
    const roadmap = Array.isArray(rawRoadmap) ? rawRoadmap.filter((phase) => phase && typeof phase === 'object').map((value) => {
      const phase = record(value);
      return { ...phase, tasks: Array.isArray(phase.tasks) ? phase.tasks.filter((task) => task && typeof task === 'object').map((value) => {
        const task = record(value);
        return { ...task, completed: typeof task.completed === 'boolean' ? task.completed : Boolean(progress[String(task.id)]) };
      }) : [] };
    }) : [];
    const project = normalizeProject({
      ...data,
      id: snapshot.id,
      appIdea: data.idea ?? data.appIdea,
      experienceLevel: data.skillLevel || data.experienceLevel || 'junior_coder',
      targetPlatform: data.appType || data.targetPlatform || 'web_app',
      techStackPreference: data.techStackPreference || 'react_vite_tailwind',
      createdAt: dateString(data.createdAt), updatedAt: dateString(data.updatedAt),
      archivedAt: dateString(data.archivedAt) || null,
      blueprintStatus: savedBlueprint ? 'loaded' : 'missing',
      blueprint: { ...blueprint, aiTools: savedBlueprint?.tools ?? savedBlueprint?.aiTools ?? [], roadmap },
    }, userId);
    if (project) projects.push(project);
  }
  return projects.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}
