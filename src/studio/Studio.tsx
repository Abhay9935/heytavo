import { StudioFrame } from './StudioFrame';
import { InboxLab } from './living/InboxLab';
import { PlanReview } from './PlanReview';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Project } from '../types/blueprint';
import { VibeWorkspaceScreen } from '../components/screens/VibeWorkspaceScreen';
import { Checks, hosted, stageRequest } from './Checks';
import { downloadSource } from './files';
import schema from './records/schema.sql?raw';
import server from './records/server.mjs?raw';
import records from './records/records.mjs?raw';
import tests from './records/records.test.mjs?raw';
import html from './records/index.html?raw';
import css from './records/style.css?raw';
import client from './records/app.js?raw';

import { inboxDocument } from './inboxBridge';
const embedded = hosted ? inboxDocument(html, css, client) : undefined;

const readme = `Request inbox · private Node 24 starter
Run node --test records.test.mjs. No packages are needed.
For the first start, provision MANAGER_LOGIN (3–30 characters, start with a letter) and MANAGER_PASSWORD (12–128 characters) through your local secret manager. Run node server.mjs.
It binds to 127.0.0.1 on PORT (default 3456). Subsequent restarts use requests.sqlite. Back up the database privately. Keep all environment files and SQLite files outside source control. Never use real sensitive data in this starter. This local example needs HTTPS, secure cookies, recovery, retention and deployment review before public use.`;
const makeFiles = (config: object) =>
  Object.entries({
    'index.html': html,
    'style.css': css,
    'app.js': client,
    'config.json': JSON.stringify(config, null, 2),
    'schema.sql': schema,
    'server.mjs': server,
    'records.mjs': records,
    'records.test.mjs': tests,
    'README.md': readme,
  }).map(([name, content]) => ({ name, content, language: name.split('.').pop()! }));

function DataStudio({ project }: { project: Project }) {
  const [config, change] = useState({
    title: project.title.slice(0, 120),
    heading: /feedback/i.test(project.appIdea) ? 'Send product feedback' : 'Submit a request',
    label: 'What would you like the team to review?',
  });
  const [status, setStatus] = useState('Connecting to staging…');
  const [path, setPath] = useState('');
  const [version, setVersion] = useState(0);
  const [supabase, setSupabase] = useState(false);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLIFrameElement>(null);
  const [clientId] = useState(() => crypto.randomUUID());
  const saved = useRef(config);
  async function recordsRequest(action: string, body?: unknown) {
    const response = await stageRequest(project.id + '/records', { action, body, clientId });
    if (response.status === 401 || action === 'logout') report('');
    return response;
  }
  async function readEndpoint(base: string, action: string) {
    if (hosted) {
      const { status, data } = await recordsRequest(action);
      return Response.json(data, { status });
    }
    return fetch(base + 'api/' + action, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
  }
  useEffect(() => {
    const receive = async (event: MessageEvent) => {
      if (
        !preview.current ||
        event.source !== preview.current.contentWindow ||
        event.origin !== (hosted ? 'null' : location.origin)
      )
        return;
      if (event.data === 'studio-locked') report('');
      const port = event.ports[0];
      if (!hosted || !port) return;
      const { path, body } = event.data || {};
      try {
        if (path === 'config.json') port.postMessage({ status: 200, data: saved.current });
        else if (
          typeof path === 'string' &&
          /^api\/(submit|requests|decide|reviewer|login|logout)$/.test(path)
        )
          port.postMessage(await recordsRequest(path.slice(4), body));
        else port.postMessage({ status: 404, data: { error: 'Unknown operation.' } });
      } catch {
        port.postMessage({ status: 503, data: { error: 'Workspace unavailable. Reconnect staging.' } });
      } finally {
        port.close();
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [project.id, clientId]);
  const [result, report] = useState('');
  const [width, resize] = useState('100%');
  const files = useMemo(() => makeFiles(config), [config]);
  async function sync(operation: string, form?: HTMLFormElement) {
    setBusy(true);
    report('');
    try {
      const values = form ? Object.fromEntries(new FormData(form)) : {};
      const data = await stageRequest(project.id + '/data', { operation, config, version, ...values });
      setAvailable(true);
      setSupabase(data.storage === 'Supabase');
      if (data.config) {
        saved.current = data.config;
        change(data.config);
      }
      setVersion(data.version);
      setPath(data.path);
      if (!data.path) {
        setStatus('Connected · database has not been created');
        return;
      }
      setStatus('Checking the staging API…');
      const response = await readEndpoint(data.path, 'health');
      const health = await response.json();
      if (!response.ok || health.database !== true || health.schema !== 1)
        throw new Error('Database check failed.');
      setStatus(
        'Connected · ' +
          (data.storage === 'Supabase' ? 'Supabase PostgreSQL' : 'SQLite schema 1') +
          ' · preview revision ' +
          data.version +
          ' · public hosting off',
      );
    } catch (error) {
      setAvailable(false);
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void sync('status');
  }, []);
  async function inspect(action: string) {
    const start = performance.now();
    try {
      const response = await readEndpoint(path, action);
      report(
        'GET /api/' +
          action +
          ' · HTTP ' +
          response.status +
          ' · ' +
          Math.round(performance.now() - start) +
          ' ms\n' +
          JSON.stringify(await response.json(), null, 2),
      );
    } catch (e) {
      report((e as Error).message);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sync(path ? 'update' : 'create', event.currentTarget);
  }
  return (
    <div className="workspace-tool mt-4">
      <section className="tool-card space-y-4">
        <h3 className="font-bold text-xl">
          Request inbox · {supabase ? 'Supabase PostgreSQL' : 'Node 24 + SQLite'}
        </h3>
        <p className="text-sm text-ui-muted">
          A starter for one workflow. Visitors send a request. Staff sign in to review it. Managers can
          add reviewers. The rest of the blueprint stays planned. Use fictional data only.
        </p>
        <InboxLab project={project} files={files} />
        <form className="space-y-4" onSubmit={submit}>
          {(['title', 'heading', 'label'] as const).map((key, i) => (
            <label className="block text-sm" key={key}>
              {['Site title', 'Form heading', 'Question'][i]}
              <input
                required
                maxLength={120}
                className="block w-full rounded-lg bg-ui-inset p-3 mt-1"
                value={config[key]}
                onChange={(e) => change({ ...config, [key]: e.target.value })}
              />
            </label>
          ))}
          <details>
            <summary>
              {supabase ? 'Export only · SQLite starter schema' : 'Review migration · schema.sql'}
            </summary>
            <pre className="text-xs whitespace-pre-wrap break-words p-3">{schema}</pre>
          </details>
          <div className="tool-actions">
            <button type="button" className="tool-button" onClick={() => downloadSource(files)}>
              Export Node starter
            </button>
            <button type="button" disabled={busy} className="tool-button" onClick={() => sync('status')}>
              Reconnect staging
            </button>
          </div>
          <p role="status" className="text-sm text-ui-muted">
            {status}
          </p>
          {available && !path && (
            <>
              <label className="block">
                Manager username
                <input
                  name="login"
                  required
                  autoComplete="off"
                  pattern="[a-zA-Z][a-zA-Z0-9_\-]{2,29}"
                  placeholder="3–30 characters, start with a letter"
                  className="block w-full rounded-lg bg-ui-inset p-3 mt-1"
                />
              </label>
              <label className="block">
                Manager password
                <input
                  name="password"
                  required
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  type="password"
                  placeholder="At least 12 characters"
                  className="block w-full rounded-lg bg-ui-inset p-3 mt-1"
                />
              </label>
              <label className="block">
                <input required type="checkbox" />{' '}
                {supabase
                  ? 'Create a private test inbox in Supabase'
                  : 'Apply the reviewed migration to a new staging database'}
              </label>
            </>
          )}
          {available && (
            <button className="tool-button tool-primary" disabled={busy}>
              {path ? 'Update staging preview' : 'Create database and run'}
            </button>
          )}
        </form>
        {available && path && (
          <>
            <div className="tool-actions">
              {!hosted && (
                <a className="tool-button" href={path} target="_blank" rel="noreferrer">
                  Open preview
                </a>
              )}
              {version > 1 && (
                <button
                  className="tool-button"
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Restore previous preview settings? Records will stay intact.'))
                      void sync('rollback');
                  }}
                >
                  Roll back settings
                </button>
              )}
              {['100%', '768px', '390px'].map((size, i) => (
                <button
                  key={size}
                  className="tool-button"
                  aria-pressed={width === size}
                  onClick={() => resize(size)}
                >
                  {['Desktop', 'Tablet', 'Mobile'][i]}
                </button>
              ))}
            </div>
            <div className="overflow-auto">
              <StudioFrame
                ref={preview}
                key={version}
                title="Running request inbox"
                src={hosted ? undefined : path}
                sandbox={hosted ? 'allow-scripts allow-forms' : undefined}
                srcDoc={embedded}
                style={{ width, height: 540, border: 0, margin: 'auto', display: 'block' }}
              />
            </div>
            <h4 className="font-bold">API explorer</h4>
            <p className="text-sm">
              Sign in inside the preview for private records. These requests use the current staff
              session.
            </p>
            <div className="tool-actions">
              {['health', 'requests'].map((action) => (
                <button key={action} className="tool-button" onClick={() => inspect(action)}>
                  GET /api/{action}
                </button>
              ))}
            </div>
            {result && (
              <pre role="status" className="overflow-auto max-h-72 text-xs p-3 bg-ui-inset">
                {result}
              </pre>
            )}
          </>
        )}
      </section>
      <Checks projectId={project.id} files={files} />
    </div>
  );
}

export default function Studio({ project }: { project: Project }) {
  const [tab, select] = useState('');
  return (
    <section className="tool-card mt-4 space-y-3 text-ui-ink">
      <h2 className="text-xl font-bold">Build a prototype</h2>
      <PlanReview project={project} />
      <p className="text-sm text-ui-body">Open the editor to simulate users, inspect Visual Code DNA, mix three variants, compare versions, forecast costs or practice a change.</p>
      <p className="text-sm text-ui-muted">
        Edit a browser draft or generate a separate backend starter. Staging needs a private HeyTavo
        server. Downloads work without a server.
      </p>
      <div className="tool-actions">
        <button
          className="tool-button"
          aria-pressed={tab === 'editor'}
          onClick={() => select(tab === 'editor' ? '' : 'editor')}
        >
          Open HeyTavo Studio
        </button>
        <button
          className="tool-button"
          aria-pressed={tab === 'data'}
          onClick={() => select(tab === 'data' ? '' : 'data')}
        >
          Generate request inbox
        </button>
      </div>
      {tab === 'editor' && <VibeWorkspaceScreen key={project.id} project={project} />}
      {tab === 'data' && <DataStudio key={project.id} project={project} />}
    </section>
  );
}
