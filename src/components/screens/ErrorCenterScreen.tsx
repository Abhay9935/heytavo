import '../../styles/workspace-tools.css';
import { isRealProject } from '../../data/emptyProject';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Bug, TerminalSquare } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { useAuth } from '../../firebase/authContext';
import { readActivities, recordActivity, recordActivityDurably } from '../../utils/activityStore';
import { getResolvedErrors, saveResolvedErrors } from '../../firebase/errorCenterService';
import { userFacingError } from '../../utils/userFacingError';

export const ErrorCenterScreen: React.FC<{ project: Project; onNavigate: (screen: ScreenId) => void }> = ({
  project,
  onNavigate,
}) => {
  const { user } = useAuth();
  const [manual, setManual] = useState('');
  const [tick, setTick] = useState(0);
  const hasProject = isRealProject(project);
  const scopedProjectId = hasProject ? project.id : undefined;
  const resolvedKey = `devmentor_resolved_errors:${user?.uid || 'anon'}:${scopedProjectId || 'global'}`;
  const readResolved = (): string[] => {
    try {
      const value: unknown = JSON.parse(storage.getItem(resolvedKey) || '[]');
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  };
  const [resolved, setResolved] = useState<string[]>(readResolved);
  const [stateError, setStateError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    if (!user?.uid) return;
    const keys = [
      `devmentor_error_prefill:${user.uid}:${scopedProjectId || 'global'}`,
      `devmentor_error_prefill:${user.uid}`,
    ];
    const found = keys.find((key) => storage.getItem(key));
    if (!found) return;
    const value = storage.getItem(found) || '';
    storage.removeItem(found);
    if (value.trim()) setManual(value.slice(0, 12000));
  }, [user?.uid, scopedProjectId]);
  useEffect(() => {
    const refresh = () => setTick((value) => value + 1);
    window.addEventListener('devmentor-activity-changed', refresh);
    return () => window.removeEventListener('devmentor-activity-changed', refresh);
  }, []);
  useEffect(() => {
    let active = true;
    setStateError('');
    setLoading(true);
    setResolved(readResolved());
    // Account-wide Error Center works without a project. Never read or write a
    // projectWorkspaceState document for the no-project sentinel.
    if (!user?.uid) {
      setLoading(false);
      return;
    }
    getResolvedErrors(user.uid, scopedProjectId)
      .then((ids) => {
        if (!active) return;
        setResolved(ids);
        storage.setItem(resolvedKey, JSON.stringify(ids));
      })
      .catch((error) => {
        if (active)
          setStateError(userFacingError(error, 'Could not load error resolutions. Retry to reconnect.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.uid, scopedProjectId, resolvedKey, loadAttempt]);
  const errors = useMemo(() => {
    const activityErrors = readActivities(user?.uid, scopedProjectId, 100)
      .filter((x) => x.type === 'error' && x.severity === 'critical')
      .map((x) => ({
        id: x.id,
        title: x.title,
        detail: x.detail || '',
        createdAt: x.createdAt,
        screen: x.screen || ('ai_lab' as ScreenId),
      }));
    try {
      const raw = JSON.parse(storage.getItem('devmentor_last_screen_error') || 'null');
      if (raw?.message && raw.userId === user?.uid && raw.projectId === scopedProjectId)
        activityErrors.unshift({
          id: `workspace:${raw.capturedAt || raw.message}`,
          title: 'Workspace runtime error',
          detail: String(raw.message),
          createdAt: raw.capturedAt || new Date().toISOString(),
          screen: 'ai_lab' as ScreenId,
        });
    } catch {}
    return activityErrors.filter((x) => !resolved.includes(x.id));
  }, [user?.uid, scopedProjectId, resolved, tick]);
  const addManual = async () => {
    if (!manual.trim() || !user?.uid || busy) return;
    setBusy(true);
    setStateError('');
    try {
      await recordActivityDurably(user.uid, {
        type: 'error',
        title: 'Manually recorded error',
        detail: manual.trim(),
        projectId: scopedProjectId,
        screen: 'error_center',
        severity: 'critical',
      });
      setManual('');
      setQuery('');
      setTick((value) => value + 1);
    } catch (error) {
      setStateError(userFacingError(error, 'The error could not be saved. Your text is still here; retry.'));
    } finally {
      setBusy(false);
    }
  };
  const markResolved = async (id: string) => {
    if (!user?.uid || busy || loading) return;
    const item = errors.find((entry) => entry.id === id);
    const next = [...new Set([...resolved, id])];
    setBusy(true);
    setStateError('');
    try {
      await saveResolvedErrors(user.uid, next, scopedProjectId);
      setResolved(next);
      storage.setItem(resolvedKey, JSON.stringify(next));
      recordActivity(user.uid, {
        type: 'error',
        title: 'Recorded error resolved',
        detail: item?.detail || item?.title || id,
        projectId: scopedProjectId,
        screen: 'error_center',
        severity: 'success',
      });
    } catch (error) {
      setStateError(
        userFacingError(error, 'Could not save the resolution. The error remains active; retry.'),
      );
    } finally {
      setBusy(false);
    }
  };
  const askMentor = (detail: string) => {
    storage.setItem(
      `devmentor_copilot_prefill:${user?.uid || 'anonymous'}${scopedProjectId ? ':' + scopedProjectId : ''}`,
      `Help me debug this exact error. Explain meaning, likely cause, where to inspect, smallest safe fix, and verification steps:\n\n${detail}`,
    );
    onNavigate('ai_copilot');
  };
  const [query, setQuery] = useState('');
  const visible = errors.filter((error) =>
    (error.title + ' ' + error.detail).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="workspace-tool">
      {loading && (
        <p role="status" className="text-xs text-ui-muted">
          Loading recorded error state…
        </p>
      )}
      {stateError && (
        <div
          role="alert"
          className="rounded-xl border border-ui-danger/25 bg-ui-danger-tint p-3 text-sm text-ui-danger"
        >
          {stateError}{' '}
          <button onClick={() => setLoadAttempt((value) => value + 1)} className="underline ml-2">
            Retry connection
          </button>
        </div>
      )}
      <header className="tool-heading">
        <div>
          <span className="tool-tag">
            <Bug size={17} />
            Diagnostics
          </span>
          <h1>Error Center</h1>
          <p>Track errors recorded by HeyTavo. Paste build or terminal output to add it manually.</p>
        </div>
        <div
          className={`rounded-full text-sm font-semibold px-4 py-2 ${errors.length ? 'bg-ui-danger-tint text-ui-danger' : 'bg-ui-success-tint text-ui-success'}`}
        >
          {errors.length} active
        </div>
      </header>
      <section className="grid lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] items-start gap-5">
        <div className="tool-card">
          <h2 className="flex items-center gap-2 font-semibold">
            <TerminalSquare size={19} className="text-ui-accent" /> Add an error manually
          </h2>
          <textarea
            aria-label="Error details"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Paste your error message here…"
            className="tool-field mt-4 min-h-48 font-mono"
          />
          <p className="text-xs text-ui-muted mt-2">
            Remove passwords, tokens and personal information before saving.
          </p>
          <button
            onClick={addManual}
            disabled={busy || loading || !manual.trim()}
            className="tool-button tool-primary mt-4 w-full"
          >
            Add to Error Center
          </button>
        </div>
        <div className="space-y-3">
          {errors.length > 0 && (
            <input
              className="tool-field"
              type="search"
              aria-label="Search active errors"
              placeholder="Search active errors…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {visible.length ? (
            visible.map((error) => (
              <article key={error.id} className="tool-card">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase text-ui-danger">ACTIVE PROBLEM</div>
                    <h2 className="text-sm font-bold text-ui-ink mt-1">{error.title}</h2>
                    <div className="text-xs text-ui-muted mt-1">
                      {new Date(error.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <AlertTriangle className="w-5 h-5 text-ui-danger" />
                </div>
                <pre className="mt-4 whitespace-pre-wrap text-sm leading-5 text-ui-muted rounded-xl border border-ui-line bg-ui-inset p-3">
                  {error.detail}
                </pre>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    onClick={() => askMentor(error.detail)}
                    className="px-3 py-2 rounded-xl border border-ui-accent/25 text-sm text-ui-accent flex items-center gap-2"
                  >
                    <DevMentorLogoIcon className="w-3.5 h-3.5" /> Ask Tavo AI
                  </button>
                  <button
                    onClick={() => onNavigate(error.screen)}
                    className="px-3 py-2 rounded-xl border border-ui-accent/25 text-sm text-ui-accent-secondary"
                  >
                    Open related workspace
                  </button>
                  <button
                    disabled={busy || loading}
                    onClick={() => markResolved(error.id)}
                    className="px-3 py-2 rounded-xl border border-ui-success/25 text-sm text-ui-success flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark resolved
                  </button>
                </div>
              </article>
            ))
          ) : errors.length ? (
            <p role="status">No matching errors.</p>
          ) : (
            !loading &&
            !stateError && (
              <div className="tool-card text-center grid place-content-center min-h-64 lg:min-h-96">
                <div className="rounded-full p-4 bg-ui-success-tint mx-auto">
                  <CheckCircle2 size={28} className="text-ui-success" />
                </div>
                <h2 className="font-bold mt-4">No active recorded errors</h2>
                <p className="text-sm text-ui-muted mt-2 max-w-sm">
                  When a new error appears, you can ask Tavo AI for help and mark it resolved here.
                </p>
              </div>
            )
          )}
        </div>
      </section>
    </div>
  );
};
