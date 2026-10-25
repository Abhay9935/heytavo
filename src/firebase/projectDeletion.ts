import { collection, doc, getDocFromServer, getDocsFromServer, query, where, writeBatch, type DocumentReference, type Firestore } from 'firebase/firestore';

/** Only delete documents returned by an owner-scoped query. Deleting an absent
 * document fails owner-based rules and would cancel an otherwise valid batch. */
export async function deleteOwnedProject(db: Firestore, userId: string, projectId: string): Promise<void> {
  if (!userId || !projectId) throw new Error('Sign in and select a project before deleting.');
  const project = await getDocFromServer(doc(db, 'projects', projectId));
  // Idempotent retries: a successful cloud deletion is never recreated locally.
  if (!project.exists()) return;
  if (project.data().ownerId !== userId) throw new Error('This project belongs to another account.');
  const names = ['roadmapProgress', 'generatedPrompts', 'projectWorkspaceState', 'repositoryScans', 'aiConversations'];
  const related = await Promise.all(names.map((name) => getDocsFromServer(query(collection(db, name), where('ownerId', '==', userId), where('projectId', '==', projectId)))));
  const blueprints = await getDocsFromServer(query(collection(db, 'blueprints'), where('ownerId', '==', userId)));
  const refs: DocumentReference[] = [
    ...related.flatMap((snapshot) => snapshot.docs.map((item) => item.ref)),
    ...blueprints.docs.filter((item) => item.id === `bp_${projectId}` || item.data().projectId === projectId).map((item) => item.ref),
  ];
  // Firestore allows 500 writes per commit. Keep the parent until cleanup succeeds
  // so partial cleanup failures remain visible and can be retried safely.
  while (refs.length > 399) {
    const batch = writeBatch(db);
    refs.splice(0, 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
  const finalBatch = writeBatch(db);
  refs.forEach((ref) => finalBatch.delete(ref));
  finalBatch.delete(project.ref);
  await finalBatch.commit();
}
