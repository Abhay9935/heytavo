import { session, storage } from '../../utils/browserStorage';
import { newDiscovery, type DiscoveryDraft, type QuestionId } from './discoveryEngine';

export const guestDraftKey = 'devmentor_discovery:guest:v1';
export const handoffKey = 'devmentor_discovery:sign-in-handoff';
export const draftKey = (uid?: string) => (uid ? `devmentor_discovery:${uid}:v1` : guestDraftKey);
const validId = /^proj_[a-f0-9-]{36}$/i;

export function parseDiscovery(raw: string | null): DiscoveryDraft | null {
  try {
    const value = JSON.parse(raw || 'null');
    if (
      value?.version !== 1 ||
      typeof value.id !== 'string' ||
      !validId.test(value.id) ||
      !value.answers ||
      typeof value.answers !== 'object' ||
      Array.isArray(value.answers)
    )
      return null;
    const base = newDiscovery();
    const ids: QuestionId[] = [
      'idea',
      'goal',
      'users',
      'features',
      'workflow',
      'platform',
      'accounts',
      'ai',
      'data',
      'realtime',
      'payments',
      'security',
      'experience',
      'deployment',
    ];
    const answers = Object.fromEntries(
      Object.entries(value.answers)
        .filter(([id, answer]) => ids.includes(id as QuestionId) && typeof answer === 'string')
        .map(([id, answer]) => [id, (answer as string).slice(0, 4000)]),
    );
    const details = { ...base.details };
    for (const key of Object.keys(details) as Array<keyof typeof details>) {
      if (key !== 'techStack' && typeof value.details?.[key] === 'string')
        details[key] = value.details[key].slice(0, key === 'title' ? 120 : 4000);
    }
    if (
      ['react_vite_tailwind', 'nextjs_supabase', 'mern_stack', 'python_fastapi_react'].includes(
        value.details?.techStack,
      )
    )
      details.techStack = value.details.techStack;
    return {
      version: 1,
      id: value.id,
      answers,
      skipped: Array.isArray(value.skipped)
        ? value.skipped.filter((id: unknown) => ids.includes(id as QuestionId))
        : [],
      details,
    };
  } catch {
    return null;
  }
}
export function loadDiscovery(uid?: string): DiscoveryDraft {
  if (uid && session.getItem(handoffKey) === '1') {
    const guest = parseDiscovery(session.getItem(guestDraftKey));
    if (guest) return guest;
  }
  return parseDiscovery((uid ? storage : session).getItem(draftKey(uid))) || newDiscovery();
}
export function saveDiscovery(draft: DiscoveryDraft, uid?: string): boolean {
  return (uid ? storage : session).setItem(draftKey(uid), JSON.stringify(draft));
}
export function clearDiscovery(uid?: string) {
  (uid ? storage : session).removeItem(draftKey(uid));
}
