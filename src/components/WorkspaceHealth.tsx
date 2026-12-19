import { useEffect, useState } from 'react';
import { workspaceApiFetch, WorkspaceApiRouteError } from '../services/workspaceTransport';

export function WorkspaceHealth() {
  const [attempt, retry] = useState(0);
  const [status, set] = useState(['Connecting', 'Checking the workspace API…']);
  useEffect(() => {
    const controller = new AbortController();
    set(['Connecting', 'Checking the workspace API…']);
    void workspaceApiFetch('/api/workspace/health', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (response.status === 503 && data.error) {
          if (!controller.signal.aborted) set(['Unavailable', data.error]);
          return;
        }
        if (!response.ok || data.service !== 'heytavo-workspace') throw new Error();
        if (!controller.signal.aborted)
          set([
            'Connected',
            data.freeOnly
              ? 'Checkpoints and test inboxes use Supabase. Guided builds are available. Run code locally.'
              : data.runnerConfigured
                ? 'Runner configured. Run a check to test execution. Verify providers separately.'
                : 'Automated checks unavailable. The host needs an isolated runner. Model access requires a separate test.',
          ]);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          set(
            error instanceof WorkspaceApiRouteError
              ? [
                  'Disconnected',
                  'This host did not return workspace data. The site owner must configure the HTTPS workspace API. Planning is still available.',
                ]
              : ['Error', 'Check your connection and server availability, then reconnect.'],
          );
      });
    return () => controller.abort();
  }, [attempt]);
  return (
    <section className="flex flex-wrap items-center gap-3 border-b border-ui-line py-2 text-sm">
      <div className="flex flex-1 min-w-48 flex-wrap gap-x-3 items-baseline" role="status">
        <strong>Workspace · {status[0]}</strong>
        <p className="text-ui-muted">{status[1]}</p>
      </div>
      <button
        type="button"
        className="app-control"
        disabled={status[0] === 'Connecting'}
        onClick={() => retry((n) => n + 1)}
      >
        Reconnect workspace
      </button>
    </section>
  );
}
