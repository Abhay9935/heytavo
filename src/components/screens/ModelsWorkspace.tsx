import { askProjectMentor, linkedModelFailure } from '../../services/workspaceMentor';
import { checkFreeModels, checkSummary, type ModelCheck } from '../../services/freeModelChecks';
import { copyTextSafely } from '../../utils/copyText';
import { WorkspaceHealth } from '../WorkspaceHealth';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Cloud, KeyRound, LockKeyhole } from 'lucide-react';
import { useAuth } from '../../firebase/authContext';
import {
  connectWorkspaceModel,
  disconnectWorkspaceModel,
  listWorkspaceConnections,
  reconnectWorkspaceModel,
  type WorkspaceModelConnection,
  type WorkspaceModelSelection,
  type WorkspaceProvider,
  type PersonalProvider,
} from '../../services/workspaceModels';
import { linkedTestPrompt, personalProviderLabels, workspaceProviderLabels } from '../../types/workspaceModels';
import { WorkspaceApiRouteError } from '../../services/workspaceTransport';

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-ui-line bg-ui-panel px-3 py-2 text-sm font-medium text-ui-ink hover:bg-ui-hover disabled:opacity-60';
const inputClass = 'w-full rounded-lg border border-ui-line bg-ui-panel px-3 py-2 text-sm text-ui-ink';
const providers = Object.keys(workspaceProviderLabels) as WorkspaceProvider[];
const providerName = (provider: PersonalProvider) =>
  provider === 'anthropic' ? 'Anthropic' : personalProviderLabels[provider];
const connectionName = (connection: WorkspaceModelConnection) =>
  connection.provider === 'cloudflare' ||
  connection.id.startsWith('byok-') ||
  connection.label === providerName(connection.provider)
    ? connection.label
    : `${connection.label} · ${providerName(connection.provider)}`;
const providerKeyPages: Record<PersonalProvider, string> = {
  openai: 'https://platform.openai.com/api-keys',
  anthropic: 'https://platform.claude.com/settings/keys',
  mistral: 'https://console.mistral.ai/api-keys/',
  deepseek: 'https://platform.deepseek.com/api_keys',
  groq: 'https://console.groq.com/keys',
  openrouter: 'https://openrouter.ai/settings/keys',
};
const modelTips: Record<string, string> = {
  'llama-3.3-70b': 'Architecture and trade-offs',
  'qwen-coder-32b': 'Write and debug code',
  'mistral-small-24b': 'Review a change',
  'llama-4-scout': 'Explore a project plan',
  'gpt-oss-20b': 'Fast text replies · 10 GPT-OSS requests per day across both models',
  'gpt-oss-120b': 'Reasoning · Shares the 10-request daily GPT-OSS limit (UTC)',
  'granite-4-micro': 'Short, focused questions',
};

function OpenAIAccountLinks() {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ui-accent underline">
      <a target="_blank" rel="noopener noreferrer" href="https://platform.openai.com/settings/organization/limits">
        OpenAI API limits
      </a>
      <a target="_blank" rel="noopener noreferrer" href="https://platform.openai.com/settings/organization/billing/overview">
        OpenAI API credits
      </a>
    </div>
  );
}

function PersonalModelTest({ connection, disabled, reload }: {
  connection: WorkspaceModelConnection;
  disabled: boolean;
  reload: () => void;
}) {
  const { user } = useAuth();
  const [modelId, setModelId] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function test() {
    if (!user || disabled || request.current || !connection.models.some(model => model.id === modelId)) return;
    const selection = { connectionId: connection.id, modelId };
    const controller = new AbortController();
    request.current = controller;
    setRunning(true);
    setResult(null);
    const start = performance.now();
    try {
      // One explicit, potentially billable request. No chat, attachment or project context.
      const { answer } = await askProjectMentor(user, {
        selection, mode: 'normal', prompt: linkedTestPrompt,
      }, controller.signal);
      if (controller.signal.aborted) return;
      const time = ((performance.now() - start) / 1000).toFixed(1);
      setResult({ success: true, message: `${modelId} replied in ${time}s · ${answer.trim().slice(0, 160)}` });
      reload();
    } catch (error) {
      if (controller.signal.aborted) return;
      setResult({ success: false, message: linkedModelFailure(error, selection) });
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setRunning(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-2 border-t border-ui-line pt-3 text-sm">
      <label className="grid min-w-0 gap-1 text-ui-ink">
        Test a model from {connectionName(connection)}
        <select className={inputClass + ' min-w-0'} value={modelId} disabled={running || disabled}
          onChange={event => { setModelId(event.target.value); setResult(null); }}>
          <option value="" disabled>Choose a model</option>
          {connection.models.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
        </select>
      </label>
      <p className="text-xs leading-relaxed text-ui-muted">
        Sends one math question using your API credits. Your project and chat stay private.
      </p>
      <button type="button" className={buttonClass + ' justify-self-start'} onClick={test}
        disabled={running || disabled || !modelId}>{running ? 'Waiting for reply…' : 'Test reply'}</button>
      {result && !result.success && connection.provider === 'openai' && <OpenAIAccountLinks />}
      {result && (
        <p role="status" className={'break-words ' + (result.success ? 'text-ui-ink' : 'text-ui-danger')}>
          {result.message}
        </p>
      )}
    </div>
  );
}

function FreeModelTest({ models }: { models: WorkspaceModelConnection['models'] }) {
  const { user } = useAuth();
  const current = useRef<AbortController | null>(null);
  const [running, setRunning] = useState(false);
  const [checks, setChecks] = useState<ModelCheck[]>([]);
  const [status, setStatus] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  useEffect(() => () => current.current?.abort(), []);
  const start = async () => {
    if (!user || current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setRunning(true);
    setChecks([]);
    setCopyStatus('');
    try {
      await checkFreeModels(user, models, controller.signal, setStatus, (check) =>
        setChecks((prev) => [...prev, check]),
      );
    } catch {
      setStatus('Could not complete the test. Please try again.');
    } finally {
      current.current = null;
      setRunning(false);
    }
  };
  const stop = () => {
    current.current?.abort();
    setStatus('Test stopped');
  };
  const passed = checks.filter((check) => check.outcome === 'Passed').length;
  const summary = `${passed} of ${models.length} passed`;
  const copy = async () => {
    const report = [summary, ...checks.map(checkSummary)].join('\n\n');
    setCopyStatus((await copyTextSafely(report)) ? 'Copied' : 'Select the results to copy manually.');
  };
  return (
    <div className="space-y-3 rounded-2xl border border-ui-line bg-ui-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[12rem]">
          <p role="status" className="text-sm font-medium text-ui-ink">
            {status ? `${status} · ${summary}` : 'Check live replies'}
          </p>
          <p className="mt-1 text-xs text-ui-muted">
            {running
              ? 'Keep this tab open. Free accounts allow four requests per minute.'
              : 'One JavaScript question per model using the shared free allowance. About 1–2 minutes. No project data or personal keys.'}
          </p>
        </div>
        <button type="button" className={buttonClass} onClick={running ? stop : start}>
          {running ? 'Stop test' : 'Test free models'}
        </button>
      </div>
      {!!checks.length && (
        <ul className="divide-y divide-ui-line text-sm">
          {checks.map((check) => (
            <li key={check.id} className="py-2">
              <div className="flex flex-wrap justify-between gap-1">
                <strong className="text-ui-ink">{check.name}</strong>
                <span className={check.outcome === 'Failed' ? 'text-ui-danger' : 'text-ui-accent'}>
                  {check.outcome} · {check.seconds}s
                </span>
              </div>
              <p className="my-1 text-xs text-ui-muted">{check.question}</p>
              <p className="break-words text-ui-ink">{check.detail}</p>
            </li>
          ))}
        </ul>
      )}
      {!running && !!checks.length && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={buttonClass} onClick={copy}>
            Copy results
          </button>
          <span className="text-xs text-ui-muted" role="status">
            {copyStatus}
          </span>
        </div>
      )}
    </div>
  );
}

function FreeModels({ connection }: { connection: WorkspaceModelConnection }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-ui-ink">
          <Cloud size={18} className="text-ui-accent" />
          Free models
        </h2>
        <span className="text-xs text-ui-muted">Cloudflare Workers AI · Text only</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {connection.models.map((m) => (
          <a
            key={m.id}
            href={`?screen=ai_copilot&freeModel=${encodeURIComponent(m.id)}`}
            className="group flex min-w-0 items-start justify-between gap-3 rounded-2xl border border-ui-line bg-ui-panel p-4 hover:border-ui-accent focus-visible:outline-ui-accent"
          >
            <div>
              <h3 className="font-semibold text-ui-ink">{m.name}</h3>
              <p className="mt-1 text-sm text-ui-muted">{modelTips[m.id] || 'Ask Tavo AI'}</p>
              {m.verified && (
                <span className="mt-2 inline-flex items-center gap-1 text-xs text-ui-accent">
                  <Check size={13} />
                  Used successfully
                </span>
              )}
            </div>
            <ArrowUpRight size={16} className="shrink-0 text-ui-accent" aria-hidden="true" />
          </a>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-ui-muted">
        Choose a model to open Tavo AI. The free daily allowance is shared. If it runs out, requests stop
        without using your personal keys.
      </p>
      {connection.id === 'workers-free' && connection.models.length > 0 && (
        <FreeModelTest models={connection.models} />
      )}
    </section>
  );
}

function useConnections() {
  const { user } = useAuth();
  const uid = user?.uid;
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{
    uid?: string;
    connections: WorkspaceModelConnection[];
    error: Error | null;
    pending: boolean;
  }>({
    connections: [],
    error: null,
    pending: true,
  });
  useEffect(() => {
    let active = true;
    if (!uid) return;
    setState((previous) => ({
      uid,
      connections: previous.uid === uid ? previous.connections : [],
      error: null,
      pending: true,
    }));
    void listWorkspaceConnections().then(
      (connections) => {
        if (active) setState({ uid, connections, error: null, pending: false });
      },
      (cause) => {
        if (!active) return;
        const error = cause instanceof Error ? cause : new Error('Could not load model connections.');
        setState({ uid, connections: [], error, pending: false });
      },
    );
    return () => {
      active = false;
    };
  }, [uid, revision]);
  return {
    ...(state.uid === uid ? state : { connections: [], error: null, pending: Boolean(uid) }),
    reload: () => setRevision((value) => value + 1),
  };
}

export function WorkspaceModelPicker({
  value,
  onChange,
  disabled = false,
  missingRouteHint,
  lastVerified,
  offerFreeModel,
  compact = false,
}: {
  value: WorkspaceModelSelection | null;
  onChange: (selection: WorkspaceModelSelection) => void;
  disabled?: boolean;
  missingRouteHint?: string;
  lastVerified?: WorkspaceModelSelection;
  offerFreeModel?: boolean;
  compact?: boolean;
}) {
  const id = useId();
  const { connections, pending, error, reload } = useConnections();
  const usable = connections.filter((connection) => connection.status === 'connected' && connection.models.length);
  const selected = usable.find(
    (connection) =>
      connection.id === value?.connectionId && connection.models.some((model) => model.id === value.modelId),
  );
  const free = usable.find(item => item.id === 'workers-free' && item.provider === 'cloudflare');
  const proven = selected?.provider === 'openai' && selected.models.find(model =>
    model.id !== value?.modelId && (model.verified ||
      (lastVerified?.connectionId === selected.id && lastVerified.modelId === model.id)));
  const alternative = free?.models.find(m => m.verified) || free?.models[0];
  const chosen = selected && value ? `${selected.id}/${value.modelId}` : '';
  if (error instanceof WorkspaceApiRouteError) {
    return (
      <div className="flex flex-wrap gap-2 text-sm text-ui-muted">
        <p role="status">{missingRouteHint || error.message}</p>
        <button type="button" onClick={reload} className="text-ui-accent underline">
          Retry linked models
        </button>
      </div>
    );
  }
  return (
    <div className={compact ? 'mentor-model-select' : 'grid gap-1.5'}>
      <label htmlFor={id} className={compact ? 'sr-only' : 'text-sm font-medium text-ui-ink'}>
        Model and API connection
      </label>
      <select
        id={id}
        className={compact ? 'mentor-model-pill' : inputClass}
        disabled={disabled || pending || !usable.length}
        value={chosen}
        onChange={(event) => {
          const [connectionId, ...parts] = event.currentTarget.value.split('/');
          const modelId = parts.join('/');
          if (connectionId && modelId) onChange({ connectionId, modelId });
        }}
      >
        <option value="" disabled>
          {pending ? 'Loading connections…' : usable.length ? 'Choose a model' : 'Connect a provider in Models'}
        </option>
        {usable.map((connection) => (
          <optgroup
            key={connection.id}
            label={connection.provider === 'cloudflare' ? 'Free · Cloudflare' : connectionName(connection)}
          >
            {connection.models.map((model) => (
              <option key={model.id} value={`${connection.id}/${model.id}`}>
                {model.name}
                {model.verified ||
                (lastVerified?.connectionId === connection.id && lastVerified.modelId === model.id)
                  ? ' · Used successfully'
                  : ''}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {selected && !compact && (
        <span className="text-xs text-ui-muted">
          {selected.provider === 'cloudflare'
            ? 'Free daily allowance · Text only'
            : selected.id.startsWith('byok-')
              ? 'Uses your API credits · Text only'
              : 'API billing connection'}{' '}
          · {connectionName(selected)}
        </span>
      )}
      {offerFreeModel && selected?.provider === 'openai' && <OpenAIAccountLinks />}
      <div className="flex flex-wrap gap-x-3 gap-y-2 text-xs">
        {offerFreeModel && selected && proven && (
          <button type="button" className="text-left font-medium text-ui-accent underline" disabled={disabled || pending}
            onClick={() => onChange({ connectionId: selected.id, modelId: proven.id })}>
            Switch to {proven.name} · Previously replied · Uses API credits
          </button>
        )}
        {offerFreeModel && alternative && (
          <button type="button" className="font-medium text-ui-accent underline" disabled={disabled || pending}
            onClick={() => onChange({ connectionId: 'workers-free', modelId: alternative.id })}>
            Switch to {alternative.name} for free
          </button>
        )}
        <a href="?screen=models" className="font-medium text-ui-accent underline underline-offset-2"
          aria-label="Manage model connections">
          {compact ? 'Manage' : 'Manage connections'}
        </a>
        {error && (
          <button type="button" onClick={reload} className="text-ui-accent underline">
            Retry loading
          </button>
        )}
      </div>
      {error && (
        <span role="alert" className="text-xs text-ui-danger">
          {error.message}
        </span>
      )}
      {!pending && value && !selected && !error && (
        <span role="status" className="text-xs text-ui-muted">
          Reconnect this API account or choose another model.
        </span>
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
  const [provider, setProvider] = useState<PersonalProvider>('openai');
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

  const free = connections.find((item) => item.provider === 'cloudflare');
  const personal = connections.filter((c) => c.provider !== 'cloudflare');
  const choices = free
    ? (free.keyProviders ?? []).filter((p) => Object.hasOwn(personalProviderLabels, p))
    : providers;
  const available = choices.filter((p) => !free || !personal.some((c) => c.provider === p));
  const chosen = available.includes(provider) ? provider : available[0];
  const activeProvider = changing && changing.provider !== 'cloudflare' ? changing.provider : chosen;
  const canConnect = !pending && !error && Boolean(changing || chosen);

  const connect = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const keyField = secretInput.current;
    if (!keyField || busy || !canConnect) return;
    const apiKey = keyField.value;
    keyField.value = '';
    const label = String(new FormData(event.currentTarget).get('label') ?? '');
    await apply(
      async () => {
        if (changing) await reconnectWorkspaceModel(changing.id, apiKey);
        else await connectWorkspaceModel({ provider: chosen, label, apiKey });
      },
      changing ? 'Connection updated.' : 'API account connected.',
    );
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-ui-ink">Models</h1>
        <p className="mt-2 text-sm text-ui-muted">
          Choose a free model for Tavo AI or use your own provider account.
        </p>
      </header>
      <WorkspaceHealth />
      {free && <FreeModels connection={free} />}
      {free && !choices.length && (
        <p role="status" className="rounded-xl border border-ui-line p-4 text-sm text-ui-muted">
          Personal API keys are unavailable on this workspace. You can still use the free models above.
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-ui-ink">
          {notice}{' '}
          <a href="?screen=ai_copilot&freeModel=choose" className="text-ui-accent underline">
            Choose a model in Tavo AI
          </a>
        </p>
      )}
      {failure && (
        <p role="alert" className="text-sm text-ui-danger">
          {failure}
        </p>
      )}
      {(!free || choices.length > 0) && (
        <div className={!canConnect ? 'grid gap-5' : 'grid items-start gap-5 lg:grid-cols-2'}>
          {canConnect && (
            <form onSubmit={connect} className="grid gap-4 rounded-2xl border border-ui-line bg-ui-panel p-5">
              <h2 className="flex items-center gap-2 font-semibold text-ui-ink">
                <KeyRound size={17} aria-hidden="true" />
                {changing ? `Reconnect ${connectionName(changing)}` : 'Connect an API account'}
              </h2>
              {!changing && (
                <>
                  <label className="grid gap-1.5 text-sm text-ui-ink">
                    Provider
                    <select
                      aria-label="Provider"
                      disabled={busy}
                      value={chosen}
                      onChange={(event) => {
                        if (secretInput.current) secretInput.current.value = '';
                        setProvider(event.target.value as PersonalProvider);
                        setFailure('');
                      }}
                      className={inputClass}
                    >
                      {available.map((value) => (
                        <option key={value} value={value}>
                          {free ? personalProviderLabels[value] : providerName(value)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!free && (
                    <label className="grid gap-1.5 text-sm text-ui-ink">
                      Connection name (optional)
                      <input name="label" maxLength={60} placeholder="Work or Personal" className={inputClass} />
                    </label>
                  )}
                </>
              )}
              <label className="grid gap-1.5 text-sm text-ui-ink">
                Provider API key
                <input
                  ref={secretInput}
                  type="password"
                  disabled={busy}
                  required
                  maxLength={1024}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className={inputClass}
                />
              </label>
              <a
                className="inline-flex items-center gap-1 text-sm text-ui-accent underline"
                target="_blank"
                rel="noopener noreferrer"
                href={providerKeyPages[activeProvider]}
              >
                Get a key from {providerName(activeProvider)}
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              {activeProvider === 'openrouter' && (
                <p className="text-xs leading-relaxed text-ui-muted">
                  OpenRouter is connected for its free models only, such as NVIDIA Nemotron 3 Ultra (Free)
                  and GLM 5.3 (Free) when available. Only free models are listed, so this connection cannot
                  spend credits. Free models allow 50 requests a day and can be slow at peak times. Paste
                  the key here, never in chat.
                </p>
              )}
              {activeProvider === 'openai' && (
                <p className="text-xs leading-relaxed text-ui-muted">
                  In your OpenAI project, choose Create new secret key. For restricted keys, allow listing
                  models and creating responses. Paste the key here, never in chat.{' '}
                  <a className="text-ui-accent underline" target="_blank" rel="noopener noreferrer"
                    href="https://platform.openai.com/settings/organization/billing/overview">Check API credits</a>
                </p>
              )}
              {free && (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-ui-muted">
                  <LockKeyhole size={15} className="mt-0.5 shrink-0" />
                  Your key is checked with the provider and stored encrypted on the server. Disconnect to remove
                  it.
                </p>
              )}
              <p className="text-xs leading-relaxed text-ui-muted">
                Your provider may charge for each message you send using this connection. ChatGPT and Claude
                subscriptions do not include API credits.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="app-control bg-ui-accent px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {busy ? 'Saving…' : changing ? 'Replace API key' : 'Connect'}
                </button>
                {changing && (
                  <button
                    type="button"
                    disabled={busy}
                    className={buttonClass}
                    onClick={() => {
                      if (secretInput.current) secretInput.current.value = '';
                      setChanging(null);
                      setFailure('');
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
          <section className="overflow-hidden rounded-2xl border border-ui-line bg-ui-panel">
            <div className="border-b border-ui-line p-5">
              <h2 className="font-semibold text-ui-ink">Your connections</h2>
              <p className="mt-1 text-xs text-ui-muted">Connecting checks the model list. Test a reply to confirm access.</p>
            </div>
            {pending && (
              <p role="status" className="p-5 text-sm text-ui-muted">
                Loading connections…
              </p>
            )}
            {error instanceof WorkspaceApiRouteError ? (
              <p role="status" className="p-5 text-sm text-ui-muted">
                {error.message}
              </p>
            ) : (
              error && (
                <div className="grid justify-items-start gap-2 p-5">
                  <p role="alert" className="text-sm text-ui-danger">
                    {error.message}
                  </p>
                  <button type="button" className={buttonClass} onClick={reload}>
                    Try again
                  </button>
                </div>
              )
            )}
            {!pending && !error && !personal.length && (
              <p className="p-5 text-sm text-ui-muted">
                {free
                  ? 'Connect an API key to see the models your provider makes available. You can save one key per provider.'
                  : 'Connect OpenAI or Anthropic to choose a model for your next task.'}
              </p>
            )}
            {personal.map((connection) => (
              <div key={connection.id} className="space-y-3 border-b border-ui-line p-5 last:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-ui-ink">{connectionName(connection)}</h3>
                    <p className="text-sm text-ui-muted">
                      {connection.status === 'connected' ? 'Connected · API billing' : 'Reconnect required'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (secretInput.current) secretInput.current.value = '';
                        setChanging(connection);
                        setConfirm(null);
                        setNotice('');
                        setFailure('');
                        requestAnimationFrame(() => secretInput.current?.focus());
                      }}
                      className={buttonClass}
                    >
                      Reconnect
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setConfirm(connection.id);
                        setChanging(null);
                        if (secretInput.current) secretInput.current.value = '';
                      }}
                      className={buttonClass}
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
                {confirm === connection.id && (
                  <div className="flex flex-wrap items-center gap-2 text-sm text-ui-muted">
                    Remove the stored API key for {connection.label}?
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={busy}
                      onClick={() =>
                        void apply(() => disconnectWorkspaceModel(connection.id), 'Connection removed.')
                      }
                    >
                      Remove key
                    </button>
                    <button type="button" className={buttonClass} disabled={busy} onClick={() => setConfirm(null)}>
                      Cancel
                    </button>
                  </div>
                )}
                {connection.status === 'connected' && connection.models.length > 0 && (
                  <PersonalModelTest connection={connection} reload={reload}
                    disabled={busy || pending || changing?.id === connection.id || confirm === connection.id} />
                )}
                {connection.models.length ? (
                  <details className="text-sm text-ui-muted">
                    <summary className="cursor-pointer text-ui-ink">
                      {connection.models.length} listed models
                    </summary>
                    <ul className="mt-3 grid max-h-60 gap-2 overflow-auto">
                      {connection.models.map((model) => (
                        <li className="break-words" key={model.id}>
                          <span className="text-ui-ink">{model.name}</span> ·{' '}
                          {model.verified ? 'Used successfully' : 'Not tested yet'}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  <p className="text-sm text-ui-muted">This API key has no supported models in its catalog.</p>
                )}
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
