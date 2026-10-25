import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { getProjectWorkspaceState, saveProjectWorkspaceState } from './projectWorkspaceStateService';

export async function getResolvedErrors(userId: string, projectId?: string): Promise<string[]> {
  if (projectId) return (await getProjectWorkspaceState(userId, projectId)).resolvedErrorIds;
  if (!isFirebaseConfigured || !db) return [];
  const snapshot = await getDoc(doc(db, 'users', userId));
  const value: unknown = snapshot.data()?.resolvedErrorIds;
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(-500) : [];
}
export async function saveResolvedErrors(userId: string, ids: string[], projectId?: string): Promise<void> {
  if (projectId) return saveProjectWorkspaceState(userId, projectId, { resolvedErrorIds: ids });
  if (!isFirebaseConfigured || !db) throw new Error('Sign in with Firebase before saving error resolutions.');
  await setDoc(doc(db, 'users', userId), { resolvedErrorIds: ids.slice(-500), errorsUpdatedAt: serverTimestamp() }, { merge: true });
}
