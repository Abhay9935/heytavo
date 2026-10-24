import { readOwnedProjectDocument } from './projectDocuments';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { sanitizeForFirestore } from './serialization';
import { db, isFirebaseConfigured } from './config';

export interface PersistedAiMessage {
  role: 'user' | 'assistant';
  text: string;
  mode?: string;
  model?: string;
  createdAt?: string;
}

const cleanMessages = (value: unknown): PersistedAiMessage[] => {
  if (!Array.isArray(value)) return [];
  return value.slice(-40).flatMap((item:any) => {
    if (!item || !['user','assistant'].includes(item.role) || typeof item.text !== 'string') return [];
    return [sanitizeForFirestore({ role:item.role, text:item.text.slice(0,12000), mode:item.mode?String(item.mode).slice(0,40):undefined, model:item.model?String(item.model).slice(0,80):undefined, createdAt:item.createdAt?String(item.createdAt):undefined }) as PersistedAiMessage];
  });
};

export async function getAiConversation(userId:string, projectId:string):Promise<PersistedAiMessage[]> {
  if (!isFirebaseConfigured || !db) return [];
  const data=await readOwnedProjectDocument(db,'aiConversations',userId,projectId);
  return data?cleanMessages(data.messages):[];
}

export async function saveAiConversation(userId:string, projectId:string, messages:PersistedAiMessage[]):Promise<void> {
  if (!isFirebaseConfigured || !db) throw new Error('Firebase is not configured.');
  await setDoc(doc(db,'aiConversations',`${userId}_${projectId}`),{
    ownerId:userId, projectId, messages:cleanMessages(messages), updatedAt:serverTimestamp(),
  },{merge:true});
}
