import { WorkspaceHealth } from '../WorkspaceHealth';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../../firebase/authContext';
import {
  connectWorkspaceModel,
  disconnectWorkspaceModel,
  listWorkspaceConnections,
  reconnectWorkspaceModel,
  type WorkspaceModelConnection,
  type WorkspaceModelSelection,
  type WorkspaceProvider,
} from '../../services/workspaceModels';
import { workspaceProviderLabels } from '../../types/workspaceModels';
import { WorkspaceApiRouteError } from '../../services/workspaceTransport';

const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-lg border border-ui-line bg-ui-panel px-3 py-2 text-sm font-medium text-ui-ink hover:bg-ui-hover disabled:opacity-60';
const inputClass = 'w-full rounded-lg border border-ui-line bg-ui-panel px-3 py-2 text-sm text-ui-ink';
const providers = Object.keys(workspaceProviderLabels) as WorkspaceProvider[];
const connectionName = (connection: WorkspaceModelConnection) => connection.provider === 'cloudflare' || connection.label === workspaceProviderLabels[connection.provider]
  ? connection.label : `${connection.label} · ${workspaceProviderLabels[connection.provider]}`;

function useConnections() {
  const { user } = useAuth();
  const uid = user?.uid;
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ uid?: string; connections: WorkspaceModelConnection[]; error: Error | null; pending: boolean }>({
    connections: [], error: null, pending: true,
  });
  useEffect(() => {
    let active = true;
    if (!uid) return;
    setState(previous => ({ uid, connections: previous.uid === uid ? previous.connections : [], error: null, pending: true }));
    void listWorkspaceConnections().then(
      connections => { if (active) setState({ uid, connections, error: null, pending: false }); },
      cause => {
        if (!active) return;
        const error = cause instanceof Error ? cause : new Error('Could not load model connections.');
        setState({ uid, connections: [], error, pending: false });
      },
    );
    return () => { active = false; };
  }, [uid, revision]);
  return {
    ...(state.uid === uid ? state : { connections: [], error: null, pending: Boolean(uid) }),
    reload: () => setRevision(value => value + 1),
  };
}

export function WorkspaceModelPicker({ value, onChange, disabled = false, missingRouteHint }: {
  value: WorkspaceModelSelection | null;
  onChange: (selection: WorkspaceModelSelection) => void;
  disabled?: boolean;
  missingRouteHint?: string;
}) {
  const id = useId();
  const { connections, pending, error, reload } = useConnections();
  const usable = connections.filter(connection => connection.status === 'connected' && connection.models.length);
  const selected = usable.find(connection => connection.id === value?.connectionId && connection.models.some(model => model.id === value.modelId));
  const chosen = selected && value ? `${selected.id}/${value.modelId}` : '';
  if (error instanceof WorkspaceApiRouteError) {
    return <div className="flex flex-wrap gap-2 text-sm text-ui-muted">
      <p role="status">{missingRouteHint || error.message}</p>
      <button type="button" onClick={reload} className="text-ui-accent underline">Retry linked models</button>
    </div>;
  }
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ui-ink">Model and API connection</label>
      <select
        id={id}
        className={inputClass}
        disabled={disabled || pending || !usable.length}
        value={chosen}
        onChange={event => {
          const [connectionId, modelId] = event.currentTarget.value.split('/');
          if (connectionId && modelId) onChange({ connectionId, modelId });
        }}
      >
        <option value="" disabled>{pending ? 'Loading connections…' : usable.length ? 'Choose a model' : 'Connect a provider in Models'}</option>
        {usable.map(connection => (
          <optgroup key={connection.id} label={connectionName(connection)}>
            {connection.models.map(model => (
              <option key={model.id} value={`${connection.id}/${model.id}`}>
                {model.name}{model.verified ? '' : ' · inference unverified'}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {selected && <span className="text-xs text-ui-muted">{selected.provider === 'cloudflare' ? 'Free daily allowance · Text only' : 'API billing connection'} · {connectionName(selected)}</span>}
      <div className="flex flex-wrap gap-x-3 text-xs">
        <a href="?screen=models" className="font-medium text-ui-accent underline underline-offset-2">Manage connections</a>
        {error && <button type="button" onClick={reload} className="text-ui-accent underline">Retry loading</button>}
      </div>
      {error && <span role="alert" className="text-xs text-ui-danger">{error.message}</span>}
      {!pending && value && !selected && !error && (
        <span role="status" className="text-xs text-ui-muted">Reconnect this API account or choose another model.</span>
      )}
    </div>
  );
}

export function ModelsWorkspace() {
  const { user } = useAuth();
  return user && <ModelConnections key={user.uid} />;
}

function ModelConnections() {
  const { connections, error, pending, reload } = useConnections();
  const [provider, setProvider] = useState<WorkspaceProvider>('openai');
  const [changing, setChanging] = useState<WorkspaceModelConnection | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const secretInput = useRef<HTMLInputElement>(null);

  const apply = async (work: () => Promise<void>, success: string) => {
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await work();
      setChanging(null);
      setConfirm(null);
      setNotice(success);
      reload();
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not update this connection. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const free = connections.find(item => item.provider === 'cloudflare');
  if (free) return <section className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
    <h1 className="text-3xl font-semibold tracking-tight text-ui-ink">Models</h1>
    <WorkspaceHealth />
    <div className="rounded-2xl border border-ui-line bg-ui-panel p-5 space-y-3">
      <p className="text-sm text-ui-muted">Cloudflare Workers AI · Free workspace</p>
      <h2 className="text-xl font-semibold">{free.models[0]?.name}</h2>
      <p>Open Tavo AI, choose Linked model and select this model for text questions. No API key or payment card is needed.</p>
      <p className="text-sm text-ui-muted">Cloudflare processes your prompt and project context. The free daily allowance is shared across the workspace. Requests stop when the quota runs out.</p>
      <a className={buttonClass} href="?screen=ai_copilot">Open Tavo AI</a>
    </div>
  </section>;

  const connect = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const keyField = secretInput.current;
    if (!keyField || busy || pending || error) return;
    const apiKey = keyField.value;
    keyField.value = '';
    const label = String(new FormData(event.currentTarget).get('label') ?? '');
    await apply(async () => {
      if (changing) await reconnectWorkspaceModel(changing.id, apiKey);
      else await connectWorkspaceModel({ provider, label, apiKey });
    }, changing ? 'Connection updated.' : 'API account connected.');
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-ui-ink">Models</h1>
        <p className="mt-2 text-sm text-ui-muted">
          Connect the API accounts you want to use for build tasks and Mentor. Provider usage is billed to the API account you select.
        </p>
      </header>
      <WorkspaceHealth />
      <div className={pending || error ? 'grid gap-5' : 'grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]'}>
        {!pending && !error && <form onSubmit={connect} className="grid gap-4 rounded-2xl border border-ui-line bg-ui-panel p-5">
          <h2 className="flex items-center gap-2 font-semibold text-ui-ink">
            <KeyRound size={17} aria-hidden="true" />
            {changing ? `Reconnect ${connectionName(changing)}` : 'Connect an API account'}
          </h2>
          {!changing && <>
            <label className="grid gap-1.5 text-sm text-ui-ink">
              Provider
              <select aria-label="Provider" value={provider} onChange={event => setProvider(event.target.value as WorkspaceProvider)} className={inputClass}>
                {providers.map(value => <option key={value} value={value}>{workspaceProviderLabels[value]}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm text-ui-ink">
              Connection name (optional)
              <input name="label" maxLength={60} placeholder="Work or Personal" className={inputClass} />
            </label>
          </>}
          <label className="grid gap-1.5 text-sm text-ui-ink">
            Provider API key
            <input
              ref={secretInput}
              type="password"
              required
              maxLength={1024}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className={inputClass}
            />
          </label>
          <p className="text-xs leading-relaxed text-ui-muted">Google signs you in to HeyTavo. Manage API credits and billing directly with your provider.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Saving…' : changing ? 'Replace API key' : 'Connect'}</button>
            {changing && <button type="button" disabled={busy} className={buttonClass} onClick={() => {
              if (secretInput.current) secretInput.current.value = '';
              setChanging(null);
              setFailure('');
            }}>Cancel</button>}
          </div>
          {failure && <p role="alert" className="text-sm text-ui-danger">{failure}</p>}
          {notice && <p role="status" className="text-sm text-ui-muted">{notice}</p>}
        </form>}
        <section className="overflow-hidden rounded-2xl border border-ui-line bg-ui-panel">
          <div className="border-b border-ui-line p-5">
            <h2 className="font-semibold text-ui-ink">Your connections</h2>
            <p className="mt-1 text-xs text-ui-muted">A successful model response verifies inference access.</p>
          </div>
          {pending && <p role="status" className="p-5 text-sm text-ui-muted">Loading connections…</p>}
          {error instanceof WorkspaceApiRouteError ? (
            <p role="status" className="p-5 text-sm text-ui-muted">{error.message}</p>
          ) : error && (
            <div className="grid justify-items-start gap-2 p-5">
              <p role="alert" className="text-sm text-ui-danger">{error.message}</p>
              <button type="button" className={buttonClass} onClick={reload}>Try again</button>
            </div>
          )}
          {!pending && !error && !connections.length && <p className="p-5 text-sm text-ui-muted">Connect OpenAI or Anthropic to choose a model for your next task.</p>}
          {connections.map(connection => (
            <div key={connection.id} className="space-y-3 border-b border-ui-line p-5 last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-ui-ink">{connectionName(connection)}</h3>
                  <p className="text-sm text-ui-muted">{connection.status === 'connected' ? 'Connected · API billing' : 'Reconnect required'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => {
                    if (secretInput.current) secretInput.current.value = '';
                    setChanging(connection);
                    setFailure('');
                    secretInput.current?.focus();
                  }} className={buttonClass}>Reconnect</button>
                  <button type="button" disabled={busy} onClick={() => setConfirm(connection.id)} className={buttonClass}>Disconnect</button>
                </div>
              </div>
              {confirm === connection.id && <div className="flex flex-wrap items-center gap-2 text-sm text-ui-muted">
                Remove the stored API key for {connection.label}?
                <button type="button" className={buttonClass} disabled={busy} onClick={() => void apply(
                  () => disconnectWorkspaceModel(connection.id), 'Connection removed.',
                )}>Remove key</button>
                <button type="button" className={buttonClass} disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
              </div>}
              {connection.models.length ? (
                <details className="text-sm text-ui-muted">
                  <summary className="cursor-pointer text-ui-ink">{connection.models.length} listed models</summary>
                  <ul className="mt-3 grid max-h-60 gap-2 overflow-auto">
                    {connection.models.map(model => (
                      <li className="break-words" key={model.id}>
                        <span className="text-ui-ink">{model.name}</span> · {model.verified ? 'Inference verified' : 'Inference unverified'}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : <p className="text-sm text-ui-muted">This API key has no supported models in its catalog.</p>}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
