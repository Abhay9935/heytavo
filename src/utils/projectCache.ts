import { session, storage } from './browserStorage';

const tombstoneKey = (userId: string) => `devmentor_deleted_projects:${userId}`;
export function deletedProjectIds(userId: string): string[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(tombstoneKey(userId)) || '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch { return []; }
}

/** Call only after the cloud commit succeeds. Keep tombstones across sign-out. */
export function clearDeletedProjectCache(userId: string, projectId: string) {
  storage.setItem(tombstoneKey(userId), JSON.stringify([...new Set([...deletedProjectIds(userId), projectId])]));
  for (const store of [storage, session]) {
    for (const key of store.keys()) {
      if (key.startsWith('devmentor_') && (key.endsWith(`:${userId}:${projectId}`) || key.includes(`:${userId}:${projectId}:`) || key.endsWith(`_${userId}_${projectId}`) || key.includes(`_${userId}_${projectId}:`))) store.removeItem(key);
    }
    for (const key of [`devmentor_active_project_id:${userId}`, `devmentor_recent_project_id:${userId}`]) {
      if (store.getItem(key) === projectId) store.removeItem(key);
    }
    const cacheKey = `devmentor_local_projects:${userId}`;
    try {
      const value: unknown = JSON.parse(store.getItem(cacheKey) || '[]');
      if (Array.isArray(value)) store.setItem(cacheKey, JSON.stringify(value.filter((item) => item?.id !== projectId)));
    } catch { store.removeItem(cacheKey); }
  }
}
