import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { generateStudioSite } from '../firebase/aiLogicService';
import { askProjectMentor } from '../services/workspaceMentor';
import { describeAIFailure } from '../utils/aiFailure';
import { studioModels } from './freeModels';
import { bundle, proposal, read } from './build';

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done, { once: true });
  });
}

// A diagnostic must address each model directly. Never count a fallback as its answer.
export function ModelChecks({ user, hosted }: { user: User; hosted: boolean }) {
  const [results, setResults] = useState<string[]>([]);
  const [status, show] = useState('');
  const [running, setRunning] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), [user.uid]);
  const models = studioModels(hosted);
  async function run() {
    if (
      controller.current ||
      !confirm(
        'Run one real request per listed model using a sample prompt? Continue only if the hosting accounts are on free plans. This uses shared provider quotas.',
      )
    )
      return;
    const job = new AbortController();
    controller.current = job;
    const { signal } = job;
    setRunning(true);
    setResults([]);
    let workers = 0,
      reset = 0;
    try {
      for (const model of models) {
        if (signal.aborted) break;
        if (model.source === 'worker') {
          if (workers >= 4 && Date.now() < reset) {
            show('Waiting for the shared one-minute request window…');
            await pause(reset - Date.now(), signal);
          }
          if (signal.aborted) break;
          if (Date.now() >= reset) {
            reset = Date.now() + 62000;
            workers = 0;
          }
          workers++;
        }
        show('Checking ' + model.label + '…');
        const marker = 'Brew ' + crypto.getRandomValues(new Uint16Array(1))[0];
        const prompt =
          'Return only a JSON object with one key "index.html". Its value must be a short HTML body fragment for a coffee shop with an h1 containing exactly "' +
          marker +
          '" and a paragraph about coffee. No scripts or external resources.';
        let outcome = '';
        try {
          const answer =
            model.source === 'spark'
              ? (await generateStudioSite(model.id, prompt, signal)).text
              : (
                  await askProjectMentor(
                    user,
                    {
                      selection: { connectionId: 'workers-free', modelId: model.id },
                      mode: 'expert',
                      prompt,
                    },
                    signal,
                  )
                ).answer;
          if (signal.aborted) break;
          try {
            const files = proposal(answer, []);
            bundle(files);
            const html = read(files, 'index.html');
            const heading = html.match(/<h1\b[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim();
            outcome =
              heading === marker && /<p\b[^>]*>[^<]+<\/p>/i.test(html)
                ? 'Valid sample export'
                : 'Unexpected content';
          } catch {
            outcome = 'Invalid export';
          }
        } catch (error) {
          if (signal.aborted) break;
          const { kind } = describeAIFailure(error);
          outcome = kind === 'quota' ? 'Quota reached' : 'Request failed (' + kind + ')';
        }
        setResults((prev) => [...prev, model.label + ' (' + model.id + ') · ' + outcome]);
      }
    } finally {
      show(signal.aborted ? 'Stopped' : 'Checks complete');
      setRunning(false);
      controller.current = null;
    }
  }
  return (
    <details>
      <summary>Check {models.length} free models</summary>
      <p>
        Each model gets its own sample page request. This checks the returned files without running generated
        code, sharing your draft or switching models. Allow a few minutes.
      </p>
      <button className="tool-button" onClick={() => (running ? controller.current?.abort() : void run())}>
        {running ? 'Stop checks' : 'Run live checks'}
      </button>
      <p role="status">{status}</p>
      <ol>
        {results.map((result) => (
          <li key={result}>{result}</li>
        ))}
      </ol>
    </details>
  );
}
