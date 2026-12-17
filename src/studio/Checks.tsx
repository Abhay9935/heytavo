import { useEffect, useRef, useState } from 'react';
import type { DraftFile } from './files';

export async function stageRequest(path: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch('/api/staging/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-HeyTavo': 'studio' },
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(10000),
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error(
      'Staging is disconnected. Run npm run studio on the staging host and open its HeyTavo URL.',
    );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Staging request failed.');
  return data;
}

export function Checks({
  files,
  projectId,
  restore,
}: {
  files: DraftFile[];
  projectId: string;
  restore?: (files: DraftFile[]) => void;
}) {
  const [message, show] = useState('');
  const [busy, setBusy] = useState(false);
  const [versions, setVersions] = useState<string[]>([]);
  const source = useRef(files);
  source.current = files;
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    show('');
  }, [files]);
  async function run(action: string, version?: string) {
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    show('Contacting staging…');
    try {
      const data = await stageRequest(
        projectId + '/' + action,
        { files: action === 'save' || action === 'test' ? files : undefined, version },
        request.signal,
      );
      if (source.current !== files && action !== 'list') {
        show('The draft changed while staging was working. Run again to check the current files.');
        return;
      }
      if (data.files && restore) restore(data.files);
      if (data.versions) setVersions(data.versions);
      show(data.message);
    } catch (e) {
      show(request.signal.aborted ? 'Cancelled' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="tool-card" open>
      <summary className="cursor-pointer font-bold">Staging · files and tests</summary>
      <p className="text-sm text-ui-muted my-2">
        Send these files to your private staging server. Tests use Node 24 in an isolated container
        without network access. Add a .test.mjs file to run tests. Keep secrets out of source files.
      </p>
      <div className="tool-actions">
        <button className="tool-button" disabled={busy} onClick={() => run('test')}>
          Run checks
        </button>
        {restore && (
          <button className="tool-button" disabled={busy} onClick={() => run('save')}>
            Save checkpoint
          </button>
        )}
        {restore && (
          <button className="tool-button" disabled={busy} onClick={() => run('list')}>
            File history
          </button>
        )}
        {busy && (
          <button className="tool-button" onClick={() => active.current?.abort()}>
            Cancel
          </button>
        )}
        {restore &&
          versions.map((id) => (
            <button
              key={id}
              disabled={busy}
              className="tool-button"
              onClick={() => {
                if (confirm('Restore this checkpoint over the current draft? You can undo the restore.'))
                  void run('restore', id);
              }}
            >
              Restore {new Date(Number(id)).toLocaleString()}
            </button>
          ))}
      </div>
      {message && (
        <pre className="mt-3 whitespace-pre-wrap break-words text-xs" role="status">
          {message}
        </pre>
      )}
    </details>
  );
}
