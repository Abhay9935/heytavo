import { storage } from '../utils/browserStorage';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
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
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, checked]) => [key, Boolean(checked)]));
};

export async function getProjectWorkspaceState(userId: string, projectId: string): Promise<ProjectWorkspaceState> {
  if (!isFirebaseConfigured || !db) return { qaStatus: {}, deploymentChecks: {}, resolvedErrorIds: [] };
  const snap = await getDoc(doc(db, 'projectWorkspaceState', `${userId}_${projectId}`));
  if (!snap.exists()) return { qaStatus: {}, deploymentChecks: {}, resolvedErrorIds: [] };
  const data = snap.data() as any;
  return { qaStatus: cleanQa(data.qaStatus), deploymentChecks: cleanChecks(data.deploymentChecks), resolvedErrorIds: Array.isArray(data.resolvedErrorIds)?data.resolvedErrorIds.map(String).slice(-500):[] };
}

export async function saveProjectWorkspaceState(
  userId: string,
  projectId: string,
  patch: Partial<ProjectWorkspaceState>
): Promise<void> {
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
