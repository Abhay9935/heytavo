import { doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore';
import { cleanExperiments, type AiExperiment } from '../utils/aiExperiments';
import { EMPTY_PROJECT_ID } from '../data/emptyProject';

/** Merge against the cloud document inside a transaction, preserving concurrent
 * experiments from other tabs/devices and unrelated QA/Error Center fields. */
export async function mergeExperimentHistory(db: Firestore, userId: string, projectId: string, rows: AiExperiment[]): Promise<AiExperiment[]> {
  if (!userId || !projectId || projectId === EMPTY_PROJECT_ID) throw new Error('Select a project before saving experiments.');
  const ref = doc(db, 'projectWorkspaceState', `${userId}_${projectId}`);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const merged = new Map(cleanExperiments(snapshot.data()?.aiExperiments, projectId).map((row) => [row.id, row]));
    for (const row of cleanExperiments(rows, projectId)) {
      const previous = merged.get(row.id);
      if (!previous || (Date.parse(row.updatedAt) || 0) >= (Date.parse(previous.updatedAt) || 0)) merged.set(row.id, row);
    }
    const aiExperiments = cleanExperiments([...merged.values()].sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0)), projectId);
    transaction.set(ref, { ownerId: userId, projectId, aiExperiments, updatedAt: serverTimestamp() }, { merge: true });
    return aiExperiments;
  });
}
