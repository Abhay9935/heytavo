import { db, isFirebaseConfigured } from './config';
import { mergeExperimentHistory } from './aiExperimentDocuments';
import { readOwnedProjectDocument } from './projectDocuments';
import { cleanExperiments, type AiExperiment } from '../utils/aiExperiments';

export async function getAiExperiments(userId: string, projectId: string): Promise<AiExperiment[]> {
  if (!isFirebaseConfigured || !db) return [];
  const data = await readOwnedProjectDocument(db, 'projectWorkspaceState', userId, projectId);
  return cleanExperiments(data?.aiExperiments, projectId);
}
export async function saveAiExperiments(userId: string, projectId: string, experiments: AiExperiment[]): Promise<AiExperiment[]> {
  if (!userId || !projectId || !isFirebaseConfigured || !db) throw new Error('Sign in with Firebase to save experiments to the cloud.');
  return mergeExperimentHistory(db, userId, projectId, experiments);
}
