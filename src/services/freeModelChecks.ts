import type { User } from 'firebase/auth';
import type { WorkspaceModel } from '../types/workspaceModels';
import { askProjectMentor } from './workspaceMentor';

export type ModelCheck = {
  id: string;
  name: string;
  outcome: 'Passed' | 'Review answer' | 'Failed';
  seconds: string;
  question: string;
  detail: string;
};

export function checkSummary(check: ModelCheck) {
  return `${check.name} · ${check.outcome} · ${check.seconds}s\n${check.question}\n${check.detail}`;
}

async function waitForQuota(signal: AbortSignal, update: (message: string) => void, until: number) {
  while (Date.now() < until && !signal.aborted) {
    const remaining = until - Date.now();
    update(`Free request limit · Continuing in ${Math.ceil(remaining / 1000)}s`);
    await new Promise<void>((resolve) => {
      function finish() {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }
      const timer = setTimeout(finish, Math.min(1000, remaining));
      signal.addEventListener('abort', finish, { once: true });
    });
  }
}

// Use the same authenticated route as chat, with no personal connection, history or project context.
export async function checkFreeModels(
  user: User,
  models: WorkspaceModel[],
  signal: AbortSignal,
  update: (message: string) => void,
  record: (check: ModelCheck) => void,
) {
  const seed = 10 + Math.floor(Math.random() * 30);
  let reset = 0;
  let used = 0;
  let retried = false;
  for (const [index, model] of models.entries()) {
    const a = seed + index;
    const b = 5 + index;
    const question = `What does console.log(${a} + ${b}) print in JavaScript?`;
    const expected = a + b;
    while (!signal.aborted) {
      // Supabase allows four Mentor calls in a minute, shared with regular chats.
      if (used >= 4) await waitForQuota(signal, update, reset);
      if (signal.aborted) return;
      if (Date.now() >= reset) {
        used = 0;
        reset = Date.now() + 62_000;
      }
      used++;
      update(`Testing ${model.name} (${index + 1} of ${models.length})`);
      const started = performance.now();
      const deadline = AbortSignal.timeout(45_000);
      const elapsed = () => ((performance.now() - started) / 1000).toFixed(1);
      const info = { id: model.id, name: model.name, question: `${question} Expected ${expected}.` };
      try {
        const response = await askProjectMentor(
          user,
          {
            selection: { connectionId: 'workers-free', modelId: model.id },
            prompt: question + ' Start with the numeric result, then explain it in one short sentence.',
            mode: 'normal',
          },
          AbortSignal.any([signal, deadline]),
        );
        if (signal.aborted) return;
        if (response.selection?.connectionId !== 'workers-free' || response.selection.modelId !== model.id)
          throw new Error('The response did not match the selected model.');
        const answer = typeof response.answer === 'string' ? response.answer.trim() : '';
        if (!answer) throw new Error('No answer returned.');
        const correct = answer.match(/-?\d+(?:\.\d+)?/)?.[0] === String(expected);
        record({
          ...info,
          outcome: correct ? 'Passed' : 'Review answer',
          seconds: elapsed(),
          detail: answer.slice(0, 240),
        });
      } catch (error) {
        if (signal.aborted) return;
        const status = (error as { status?: number })?.status;
        if (status === 429 && (error as { code?: string }).code !== 'daily_oss_limit' && !retried) {
          retried = true;
          used = 4;
          reset = Date.now() + 62_000;
          continue;
        }
        const message = deadline.aborted
          ? 'No response within 45 seconds.'
          : error instanceof Error
            ? error.message
            : 'Request failed.';
        record({
          ...info,
          outcome: 'Failed',
          seconds: elapsed(),
          detail: status ? `HTTP ${status} · ${message}` : message,
        });
        if (status === 401 || status === 403) {
          update('Sign in again to finish testing.');
          return;
        }
      }
      break;
    }
  }
  if (!signal.aborted) update('Test complete');
}
