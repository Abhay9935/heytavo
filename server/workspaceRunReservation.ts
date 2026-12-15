import type { DocumentData, DocumentReference, Firestore } from 'firebase-admin/firestore';

/** A Firestore transaction can replay its callback. Paid or external work belongs
 * after the committed reservation and runs only for the winning caller. */
export async function reserveWorkspaceRun<T extends DocumentData>(
  db: Pick<Firestore, 'runTransaction'>, reference: DocumentReference, candidate: T,
): Promise<{ run: T; acquired: boolean }> {
  return db.runTransaction(async transaction => {
    const existing = (await transaction.get(reference)).data() as T | undefined;
    if (existing) return { run: existing, acquired: false };
    transaction.create(reference, candidate);
    return { run: candidate, acquired: true };
  });
}
