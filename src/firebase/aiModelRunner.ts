import { describeAIFailure } from "../utils/aiFailure";
/** Retry only failures a different model can resolve. Preserve project-wide
 * failures instead of hiding them behind a second, unrelated provider error. */
export async function runAIModels<T>(
  models: readonly string[],
  generate: (model: string) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  let lastError: unknown;
  for (const model of [...new Set(models)]) {
    signal?.throwIfAborted();
    try {
      return await generate(model);
    } catch (error) {
      if (signal?.aborted || !describeAIFailure(error).tryAnotherModel)
        throw error;
      lastError = error;
    }
  }
  throw lastError || new Error("No AI model was configured.");
}
