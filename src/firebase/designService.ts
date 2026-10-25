import { doc, getDoc, runTransaction } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./config";
import type { DesignWorkspaceState } from "../data/designs/types";
import { sanitizeForFirestore } from "./serialization";
import {
  emptyDesignWorkspace,
  parseDesignWorkspace,
  reduceDesignWorkspace,
} from "../utils/designWorkspace";
export {
  emptyDesignWorkspace,
  parseDesignWorkspace,
  reduceDesignWorkspace,
  designProgress,
} from "../utils/designWorkspace";
export type { DesignAction } from "../utils/designWorkspace";
import type { DesignAction } from "../utils/designWorkspace";
export async function getDesignWorkspace(
  uid: string,
): Promise<DesignWorkspaceState> {
  if (!isFirebaseConfigured || !db)
    throw new Error("Design cloud storage is unavailable.");
  const snapshot = await getDoc(doc(db, "users", uid));
  return parseDesignWorkspace(snapshot.data()?.designWorkspace);
}
export async function updateDesignWorkspace(
  uid: string,
  action: DesignAction,
): Promise<DesignWorkspaceState> {
  if (!isFirebaseConfigured || !db)
    throw new Error("Design cloud storage is unavailable.");
  const ref = doc(db, "users", uid);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const next = reduceDesignWorkspace(
      parseDesignWorkspace(snapshot.data()?.designWorkspace),
      action,
    );
    transaction.set(ref, sanitizeForFirestore({ designWorkspace: next }), {
      merge: true,
    });
    return next;
  });
}
