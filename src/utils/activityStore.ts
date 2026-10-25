import { storage } from './browserStorage';
import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import type { ScreenId } from '../types/blueprint';
import { db, isFirebaseConfigured } from '../firebase/config';
import { createClientUuid } from './clientId';

export type ActivityType = 'project' | 'roadmap' | 'repository' | 'qa' | 'learning' | 'practice' | 'ai' | 'deployment' | 'error' | 'security';
export type ActivitySeverity = 'info' | 'success' | 'warning' | 'critical';

export interface DevMentorActivity {
  id: string;
  type: ActivityType;
  title: string;
  detail?: string;
  projectId?: string;
  screen?: ScreenId;
  severity: ActivitySeverity;
  createdAt: string;
}

const activityKey = (userId: string) => `devmentor_activity:${userId}`;

export function readActivities(userId?: string | null, projectId?: string, limitCount = 80): DevMentorActivity[] {
  if (!userId) return [];
  try {
    const raw = JSON.parse(storage.getItem(activityKey(userId)) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item: any) => item && typeof item.id === 'string' && typeof item.createdAt === 'string' && typeof item.title === 'string' && (!projectId || !item.projectId || item.projectId === projectId))
      .sort((a: DevMentorActivity, b: DevMentorActivity) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limitCount);
  } catch {
    return [];
  }
}

function mergeLocalActivities(userId: string, incoming: DevMentorActivity[]) {
  const map = new Map<string, DevMentorActivity>();
  [...readActivities(userId, undefined, 500), ...incoming].forEach((event) => map.set(event.id, event));
  const merged = [...map.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 500);
  storage.setItem(activityKey(userId), JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent('devmentor-activity-changed'));
}

export async function hydrateActivitiesFromFirestore(userId: string): Promise<void> {
  if (!isFirebaseConfigured || !db || !userId) return;
  try {
    const ref = collection(db, 'users', userId, 'activities');
    const snap = await getDocs(query(ref, orderBy('createdAtServer', 'desc'), limit(300)));
    const incoming = snap.docs.map((item) => {
      const data = item.data() as any;
      return {
        id: item.id,
        type: data.type,
        title: String(data.title || 'Activity'),
        detail: data.detail ? String(data.detail) : undefined,
        projectId: data.projectId ? String(data.projectId) : undefined,
        screen: data.screen as ScreenId | undefined,
        severity: (data.severity || 'info') as ActivitySeverity,
        createdAt: String(data.createdAt || data.createdAtServer?.toDate?.()?.toISOString?.() || new Date().toISOString()),
      } as DevMentorActivity;
    });
    mergeLocalActivities(userId, incoming);
  } catch (error) {
    console.warn('Could not hydrate DevMentor activity from Firestore:', error);
  }
}

export function recordActivity(userId: string | null | undefined, input: Omit<DevMentorActivity, 'id' | 'createdAt' | 'severity'> & { severity?: ActivitySeverity }): void {
  if (!userId) return;
  const event: DevMentorActivity = {
    ...input,
    id: `activity_${createClientUuid()}`,
    createdAt: new Date().toISOString(),
    severity: input.severity || 'info',
  };
  const existing = readActivities(userId, undefined, 499);
  const duplicate = existing[0] && existing[0].title === event.title && existing[0].detail === event.detail && existing[0].projectId === event.projectId && Date.now() - Date.parse(existing[0].createdAt) < 5000;
  if (duplicate) return;
  storage.setItem(activityKey(userId), JSON.stringify([event, ...existing].slice(0, 500)));
  window.dispatchEvent(new CustomEvent('devmentor-activity-changed', { detail: event }));

  if (isFirebaseConfigured && db) {
    const cloudEvent = Object.fromEntries(Object.entries(event).filter(([, value]) => value !== undefined));
    void setDoc(doc(db, 'users', userId, 'activities', event.id), {
      ...cloudEvent,
      ownerId: userId,
      createdAtServer: serverTimestamp(),
    }).catch((error) => console.warn('Could not sync DevMentor activity to Firestore:', error));
  }
}

export function recordErrorActivity(userId: string | null | undefined, message: string, screen?: ScreenId, projectId?: string): void {
  recordActivity(userId, {
    type: 'error',
    title: 'Application error recorded',
    detail: message.slice(0, 500),
    screen,
    projectId,
    severity: 'critical',
  });
}

/** For actions that promise durable storage, wait for Firestore before reporting success. */
export async function recordActivityDurably(userId: string, input: Omit<DevMentorActivity, 'id' | 'createdAt' | 'severity'> & { severity?: ActivitySeverity }): Promise<void> {
  const event: DevMentorActivity = { ...input, id: `activity_${createClientUuid()}`, createdAt: new Date().toISOString(), severity: input.severity || 'info' };
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'users', userId, 'activities', event.id), {
      ...Object.fromEntries(Object.entries(event).filter(([, value]) => value !== undefined)), ownerId: userId, createdAtServer: serverTimestamp(),
    });
  }
  mergeLocalActivities(userId, [event]);
}
