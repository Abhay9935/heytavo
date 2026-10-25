import { readOwnedProjectDocument } from './projectDocuments';
import { EMPTY_PROJECT_ID } from '../data/emptyProject';
import { storage } from '../utils/browserStorage';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { deploymentStatusKey, qaStatusKey } from '../utils/projectIntelligence';

export type QaStatus = 'todo' | 'passed' | 'failed';

export interface ProjectWorkspaceState {
  qaStatus: Record<string, QaStatus>;
  deploymentChecks: Record<string, boolean>;
  resolvedErrorIds: string[];
}

const cleanQa = (value: unknown): Record<string, QaStatus> => {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, status]) => ['todo','passed','failed'].includes(String(status)))) as Record<string, QaStatus>;
};

const cleanChecks = (value: unknown): Record<string, boolean> => {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'));
};

export async function getProjectWorkspaceState(userId: string, projectId: string): Promise<ProjectWorkspaceState> {
  if (!userId || !projectId || projectId === EMPTY_PROJECT_ID || !isFirebaseConfigured || !db) return { qaStatus: {}, deploymentChecks: {}, resolvedErrorIds: [] };
  const data = await readOwnedProjectDocument(db, 'projectWorkspaceState', userId, projectId);
  if (!data) return { qaStatus: {}, deploymentChecks: {}, resolvedErrorIds: [] };
  return { qaStatus: cleanQa(data.qaStatus), deploymentChecks: cleanChecks(data.deploymentChecks), resolvedErrorIds: Array.isArray(data.resolvedErrorIds)?data.resolvedErrorIds.map(String).slice(-500):[] };
}

export async function saveProjectWorkspaceState(
  userId: string,
  projectId: string,
  patch: Partial<ProjectWorkspaceState>
): Promise<void> {
  if (!projectId || projectId === EMPTY_PROJECT_ID) throw new Error('Select a project before saving project-specific state.');
  if (!isFirebaseConfigured || !db) throw new Error('Firebase is not configured.');
  const payload: Record<string, unknown> = { ownerId: userId, projectId, updatedAt: serverTimestamp() };
  if (patch.qaStatus) payload.qaStatus = cleanQa(patch.qaStatus);
  if (patch.deploymentChecks) payload.deploymentChecks = cleanChecks(patch.deploymentChecks);
  if (patch.resolvedErrorIds) payload.resolvedErrorIds = patch.resolvedErrorIds.map(String).slice(-500);
  await setDoc(doc(db, 'projectWorkspaceState', `${userId}_${projectId}`), payload, { merge: true });
}

/**
 * Hydrate the browser cache used by synchronous recommendation logic. Firestore
 * remains the durable source; localStorage is only a fast cache for this device.
 */
export async function hydrateProjectWorkspaceState(userId: string, projectId: string): Promise<ProjectWorkspaceState> {
  const state = await getProjectWorkspaceState(userId, projectId);
  try {
    storage.setItem(qaStatusKey(userId, projectId), JSON.stringify(state.qaStatus));
    storage.setItem(deploymentStatusKey(userId, projectId), JSON.stringify(state.deploymentChecks));
    storage.setItem(`devmentor_resolved_errors:${userId}:${projectId}`, JSON.stringify(state.resolvedErrorIds));
    window.dispatchEvent(new CustomEvent('devmentor-project-state-changed', { detail: { projectId } }));
  } catch {
    // Cache failure does not affect cloud persistence.
  }
  return state;
}
