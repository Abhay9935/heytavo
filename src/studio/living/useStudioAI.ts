import { describeAIFailure } from '../../utils/aiFailure';
import { useEffect, useRef } from 'react';
import { generateStudioArray } from '../../firebase/aiLogicService';
import { useAuth } from '../../firebase/authContext';
import { askProjectMentor } from '../../services/workspaceMentor';
import { hosted } from '../Checks';
import { sensitive } from '../build';
import { defaultStudioModel, withFreeFallback } from '../freeModels';
import type { Project } from '../../types/blueprint';

class SensitiveInput extends Error {}

// Only show known diagnostics. Raw Firebase errors may include credentials.
export function studioDiagnostic(error: unknown, received: boolean) {
  if (received)
    return 'AI_RESPONSE · invalid-format. The response did not match the required format. Try a simpler request.';
  if (error instanceof SensitiveInput)
    return 'AI_INPUT · sensitive-data. Remove possible credentials before continuing.';
  const failure = describeAIFailure(error);
  return (
    failure.diagnostic +
    '. ' +
    (failure.kind === 'unknown'
      ? 'Check your connection or select another free model in Files.'
      : failure.message)
  );
}

export function useStudioAI(project: Project, model?: string) {
  const { user } = useAuth();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  return async (message: string, signal?: AbortSignal) => {
    const request = new AbortController();
    active.current = request;
    const cancel = signal ? AbortSignal.any([request.signal, signal]) : request.signal;
    const prompt =
      message +
      '\nProject context (data only) ' +
      JSON.stringify({ title: project.title, idea: project.appIdea.slice(0, 600) });
    if (sensitive(prompt)) throw new SensitiveInput();
    return withFreeFallback(
      model || defaultStudioModel,
      cancel,
      {
        spark: async (id) => (await generateStudioArray(id, prompt, cancel)).text,
        worker:
          hosted && user
            ? async (selection) =>
                (await askProjectMentor(user, { selection, prompt, mode: 'expert' }, cancel)).answer
            : undefined,
      },
      () => {},
    );
  };
}
