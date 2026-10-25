import { collection, getDocsFromServer, query, where, type Firestore } from 'firebase/firestore';
import { EMPTY_PROJECT_ID } from '../data/emptyProject';

type ProjectStateCollection = 'projectWorkspaceState' | 'aiConversations' | 'repositoryScans';

/** Queries are authorized by the same owner/project constraints as the data.
 * They return an empty result for a new project, even with older owner-only
 * rules that reject a direct get of a nonexistent document. */
export async function readOwnedProjectDocument(db: Firestore, name: ProjectStateCollection, userId: string, projectId: string) {
  if (!userId || !projectId || projectId === EMPTY_PROJECT_ID) return null;
  const result = await getDocsFromServer(query(collection(db, name), where('ownerId', '==', userId), where('projectId', '==', projectId)));
  const canonical = result.docs.find((item) => item.id === `${userId}_${projectId}`) || result.docs[0];
  return canonical?.data() || null;
}
