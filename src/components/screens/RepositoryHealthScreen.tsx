import '../../styles/workspace-tools.css';
import { userFacingError } from '../../utils/userFacingError';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  Github,
  Gauge,
  PackageSearch,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../firebase/authContext';
import type { Project, ScreenId } from '../../types/blueprint';
import { readRepositoryReport, readRepositoryUrl, saveRepositoryState } from '../../utils/repositoryStorage';
import { getRepositoryScan, saveRepositoryScan } from '../../firebase/repositoryScanService';
import { recordActivity, recordErrorActivity } from '../../utils/activityStore';
import { storage } from '../../utils/browserStorage';
import { RepositoryScanError, scanPublicGitHubRepository } from '../../services/repositoryAuditClient';

import { isRepositoryReport, type Report, type Severity } from '../../utils/repositoryStorage';
type View = 'overview' | 'findings' | 'files' | 'dependencies';

export const RepositoryHealthScreen: React.FC<{
  project: Project;
  onNavigate: (screen: ScreenId) => void;
}> = ({ project, onNavigate }) => {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<View>('overview');
  const [severity, setSeverity] = useState<Severity | 'All'>('All');
  const editRevision = useRef(0);
  const activeScan = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    const initialRevision = editRevision.current;
    const cachedUrl = readRepositoryUrl(user?.uid, project.id);
    const cachedReport = readRepositoryReport(user?.uid, project.id);
    setRepositoryUrl(cachedUrl);
    setReport(cachedReport);
    setLoading(false);
    setError('');
    if (user?.uid)
      getRepositoryScan(user.uid, project.id)
        .then((cloud) => {
          if (!active || editRevision.current !== initialRevision || !isRepositoryReport(cloud.report)) return;
          setRepositoryUrl(cloud.repositoryUrl);
          setReport(cloud.report);
        })
        .catch((error) => {
          if (active && editRevision.current === initialRevision && !cachedReport)
            setError(userFacingError(error, 'Could not load saved repository evidence.'));
        });
    return () => {
      active = false;
      activeScan.current?.abort();
      activeScan.current = null;
    };
  }, [user?.uid, project.id]);
  const runAudit = async () => {
    if (activeScan.current) return;
    editRevision.current++;
    const controller = new AbortController();
    activeScan.current = controller;
    const scannedUrl = repositoryUrl.trim();
    setLoading(true);
    setError('');
    try {
      const nextReport = await scanPublicGitHubRepository(scannedUrl, controller.signal);
      if (controller.signal.aborted) return;
      if (!isRepositoryReport(nextReport))
        throw new Error('The repository scanner returned an incomplete report. Retry the scan.');
      setView('overview');
      setSeverity('All');
      setQuery('');
      setReport(nextReport);
      if (user?.uid) {
        saveRepositoryState(user.uid, scannedUrl, nextReport, project.id);
        try {
          await saveRepositoryScan(user.uid, project.id, scannedUrl, nextReport);
        } catch {
          if (!controller.signal.aborted) setError('The scan is saved in this browser. Cloud sync failed.');
          return;
        }
        if (controller.signal.aborted) return;
        recordActivity(user.uid, {
          type: 'repository',
          title: 'Repository scan completed',
          detail: `${nextReport.findings.length} findings · score ${nextReport.scores.overall}/100`,
          projectId: project.id,
          screen: 'repository_health',
          severity:
            nextReport.severityCounts.Critical || nextReport.severityCounts.High ? 'warning' : 'success',
        });
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      const message = cause instanceof RepositoryScanError
        ? cause.message
        : userFacingError(cause, 'Repository analysis could not finish. Check the repository URL and retry.');
      setError(message);
      if (user?.uid)
        recordErrorActivity(user.uid, `Repository Scanner: ${message}`, 'repository_health', project.id);
    } finally {
      if (activeScan.current === controller) {
        activeScan.current = null;
        setLoading(false);
      }
    }
  };
  const findings = useMemo(
    () => report?.findings.filter((f) => severity === 'All' || f.severity === severity) || [],
    [report, severity],
  );
  const sendFinding = (finding: Report['findings'][number], target: 'ai_copilot' | 'feature_builder') => {
    const key = target === 'ai_copilot' ? 'devmentor_copilot_prefill' : 'devmentor_feature_prefill';
    const detail = [
      `Repository finding for ${project.title}`,
      `Repository: ${report?.repository.url || 'not specified'}`,
      `Severity: ${finding.severity}`,
      `Category: ${finding.category}`,
      `Finding: ${finding.title}`,
      finding.path ? `Location: ${finding.path}${finding.line ? `:${finding.line}` : ''}` : '',
      `Problem: ${finding.problem}`,
      `Impact: ${finding.impact}`,
      `Scanner recommendation: ${finding.recommendation}`,
      '',
      target === 'ai_copilot'
        ? 'Review this evidence, explain the smallest safe fix, and give verification steps. Do not claim runtime verification.'
        : 'Plan a scoped improvement/remediation for this finding. Preserve unrelated working code and require verification.',
    ]
      .filter(Boolean)
      .join('\n');
    storage.setItem(`${key}:${user?.uid || 'anonymous'}:${project.id}`, detail);
    onNavigate(target);
  };
  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    report?.findings.forEach((f) => m.set(f.category, (m.get(f.category) || 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [report]);
  const matching = findings.filter((f) =>
    [f.title, f.path, f.problem, f.category, f.recommendation]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="workspace-tool">
      <header className="tool-heading">
        <div>
          <span className="tool-tag">
            <Github size={17} />
            Public GitHub projects
          </span>
          <h1>Repository Scanner</h1>
          <p>Review source files, dependency metadata and configuration with a static scan.</p>
        </div>
        {report && (
          <div className="tool-score">
            <strong style={{ '--score': report.scores.overall + '%' } as React.CSSProperties}>
              {report.scores.overall}
            </strong>
            <span>
              Repository score<small>{report.findings.length} findings</small>
            </span>
          </div>
        )}
      </header>
      <form
        className="tool-card"
        onSubmit={(event) => {
          event.preventDefault();
          if (!loading && repositoryUrl.trim()) runAudit();
        }}
      >
        <label className="block font-semibold text-sm mb-3" htmlFor="repo-url">
          Repository URL
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="repo-url"
            value={repositoryUrl}
            onChange={(event) => {
              editRevision.current++;
              setRepositoryUrl(event.target.value);
            }}
            placeholder="https://github.com/owner/repository"
            className="tool-field min-w-0"
            disabled={loading}
          />
          <button className="tool-button tool-primary shrink-0" disabled={loading || !repositoryUrl.trim()}>
            {loading ? <RefreshCw size={17} className="animate-spin" /> : <ScanSearch size={17} />}
            {loading ? 'Scanning…' : 'Scan Repository'}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-ui-danger">
            {error}
          </p>
        )}
      </form>
      {!report ? (
        <>
          <section className="grid md:grid-cols-3 gap-4">
            {(
              [
                ['File structure', 'Source code, configuration files and workflows', FileCode2],
                ['Static findings', 'Potential issues in code and configuration', ShieldAlert],
                ['Dependencies', 'Packages and dependency metadata', PackageSearch],
              ] as const
            ).map(([label, description, Icon]) => (
              <div key={label} className="tool-card">
                <Icon size={23} className="text-ui-accent" />
                <h2 className="font-bold mt-5">{label}</h2>
                <p className="text-sm text-ui-muted mt-2">{description}</p>
              </div>
            ))}
          </section>
          <details className="tool-card">
            <summary className="font-semibold text-sm">What the repository scan evaluates</summary>
            <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3 mt-4">
              {[
                [
                  'Security',
                  'Secret exposure patterns, unsafe configuration and suspicious authorization signals.',
                ],
                [
                  'Code quality',
                  'Structure, maintainability signals, risky patterns and missing project hygiene.',
                ],
                ['Testing', 'Presence of tests and evidence that important flows have verification assets.'],
                ['Deployment', 'Build/config/workflow signals that affect release readiness.'],
                ['Dependencies', 'Dependency count and package/config surface visible to the scanner.'],
                ['Accessibility', 'Static frontend signals when the repository exposes enough evidence.'],
                ['Performance', 'Obvious static patterns; not a runtime benchmark.'],
                [
                  'Documentation',
                  'README/configuration evidence that helps another developer operate the project.',
                ],
              ].map(([t, d]) => (
                <div key={t} className="rounded-2xl border border-ui-line bg-ui-inset p-4">
                  <div className="text-[13px] font-semibold text-ui-accent-secondary">{t}</div>
                  <p className="text-[13px] text-ui-muted mt-2 leading-5">{d}</p>
                </div>
              ))}
            </div>
          </details>
        </>
      ) : (
        <>
          <section className="rounded-3xl border border-ui-line bg-ui-inset p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-ui-ink">
                <Github className="w-4 h-4 text-ui-accent-secondary" />
                {report.repository.owner}/{report.repository.name}
                <a
                  href={report.repository.url}
                  target="_blank"
                  aria-label="Open repository on GitHub"
                  rel="noreferrer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-ui-muted" />
                </a>
              </div>
              <div className="text-[13px] text-ui-muted mt-1">
                {report.repository.language || 'Mixed stack'} · {report.repository.fileCount} files ·{' '}
                {report.repository.defaultBranch}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => onNavigate('security')}
                className="px-3 py-2 rounded-xl border border-ui-danger/25 text-xs text-ui-danger"
              >
                Open Security Policy
              </button>
              <button
                onClick={() => onNavigate('testing')}
                className="px-3 py-2 rounded-xl border border-ui-accent/25 text-xs text-ui-accent-secondary"
              >
                Open QA Board
              </button>
              <button
                onClick={() => onNavigate('deployment')}
                className="px-3 py-2 rounded-xl border border-ui-success/25 text-xs text-ui-success"
              >
                Open Release Pipeline
              </button>
            </div>
          </section>
          <nav className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {(
              [
                ['overview', 'Scan Overview', Gauge],
                ['findings', 'All Findings', ShieldAlert],
                ['files', 'Repository Files', FileCode2],
                ['dependencies', 'Dependency Surface', PackageSearch],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                aria-pressed={view === id}
                onClick={() => setView(id)}
                className={`rounded-2xl border p-3 text-left ${view === id ? 'border-ui-accent/25 bg-ui-accent-tint' : 'border-ui-line bg-ui-inset'}`}
              >
                <Icon className="w-4 h-4 text-ui-accent-secondary" />
                <div className="text-[13px] font-semibold text-ui-ink mt-2">{label}</div>
              </button>
            ))}
          </nav>
          {view === 'overview' && (
            <>
              <section className="grid grid-cols-2 md:grid-cols-5 gap-2">
                {Object.entries(report.scores).map(([name, value]) => (
                  <div key={name} className="rounded-2xl border border-ui-accent/25 bg-cyan-500/[.02] p-3">
                    <div className="text-lg font-bold text-ui-ink">{value}</div>
                    <div className="text-[11px] uppercase text-ui-muted mt-1 break-words">
                      {name.replace(/([A-Z])/g, ' $1')}
                    </div>
                  </div>
                ))}
              </section>
              <div className="grid xl:grid-cols-[1fr_1fr] gap-4">
                <section className="tool-card">
                  <div className="text-xs font-bold text-ui-ink">Scan signals</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                    {[
                      [report.repository.fileCount, 'Files'],
                      [report.signals.dependencyCount, 'Dependencies'],
                      [report.signals.testFiles, 'Test files'],
                      [report.signals.workflowCount, 'CI workflows'],
                      [report.signals.hasReadme ? 'Yes' : 'No', 'README'],
                      [report.signals.hasGitignore ? 'Yes' : 'No', '.gitignore'],
                    ].map(([v, l]) => (
                      <div key={String(l)} className="rounded-2xl border border-ui-line bg-ui-panel p-4">
                        <div className="text-xl font-bold text-ui-ink">{String(v)}</div>
                        <div className="text-xs text-ui-muted mt-1">{String(l)}</div>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="tool-card">
                  <div className="text-xs font-bold text-ui-ink">Finding categories</div>
                  <div className="space-y-2 mt-4">
                    {categoryCounts.length ? (
                      categoryCounts.map(([c, n]) => (
                        <div
                          key={c}
                          className="flex items-center justify-between rounded-xl border border-ui-line bg-ui-panel p-3"
                        >
                          <span className="text-[13px] text-ui-muted">{c}</span>
                          <span className="text-[13px] font-mono text-ui-accent-secondary">{n}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-[13px] text-ui-muted">No findings were detected.</div>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
          {view === 'findings' && (
            <section className="space-y-3">
              <input
                type="search"
                className="tool-field"
                placeholder="Search findings, files and categories…"
                aria-label="Search findings"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {(['All', 'Critical', 'High', 'Medium', 'Low', 'Informational'] as const).map((s) => (
                  <button
                    key={s}
                    aria-pressed={severity === s}
                    onClick={() => setSeverity(s)}
                    className={`px-3 py-1.5 rounded-lg border text-xs ${severity === s ? 'border-ui-accent/25 bg-ui-accent-tint text-ui-accent-secondary' : 'border-ui-line text-ui-muted'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {matching.length ? (
                matching.map((f) => (
                  <article key={f.id} className="tool-card">
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase text-ui-muted">
                        {f.severity} · {f.category}
                      </span>
                      <span className="text-xs text-ui-muted">Effort {f.effort}</span>
                    </div>
                    <h3 className="text-sm font-bold text-ui-ink mt-3">{f.title}</h3>
                    {f.path && (
                      <code className="block text-[13px] text-ui-accent-secondary mt-2">
                        {f.path}
                        {f.line ? `:${f.line}` : ''}
                      </code>
                    )}
                    <div className="grid md:grid-cols-3 gap-3 mt-4">
                      <Block title="Problem" text={f.problem} />
                      <Block title="Impact" text={f.impact} />
                      <Block title="Recommendation" text={f.recommendation} />
                    </div>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <button
                        onClick={() => sendFinding(f, 'ai_copilot')}
                        className="px-3 py-2 rounded-xl border border-ui-accent/25 text-[13px] text-ui-accent"
                      >
                        Ask HeyTavo
                      </button>
                      <button
                        onClick={() => sendFinding(f, 'feature_builder')}
                        className="px-3 py-2 rounded-xl border border-ui-accent/25 text-[13px] text-ui-accent-secondary"
                      >
                        Create Improvement Task
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="rounded-3xl border border-ui-success/25 bg-emerald-500/[.025] p-8 text-center">
                  <CheckCircle2 className="w-6 h-6 text-ui-success mx-auto" />
                  <div className="text-sm font-bold text-ui-ink mt-3">No findings match these filters</div>
                </div>
              )}
            </section>
          )}
          {view === 'files' && (
            <section className="tool-card">
              <div className="text-xs font-bold text-ui-ink">Repository file evidence</div>
              <p className="text-[13px] text-ui-muted mt-2 max-w-3xl">
                The scanner saw {report.repository.fileCount} files. It intentionally analyzes selected
                source/config/security files rather than pretending to execute or deeply understand every
                file.
              </p>
              <div className="grid md:grid-cols-3 gap-3 mt-5">
                {[
                  ['Application source', 'Frontend/server source patterns'],
                  ['Configuration', 'Build, Firebase, TypeScript and environment configuration'],
                  ['Quality assets', 'Tests, workflows and documentation'],
                ].map(([t, d]) => (
                  <div key={t} className="rounded-2xl border border-ui-line bg-ui-panel p-4">
                    <FileCode2 className="w-4 h-4 text-ui-accent-secondary" />
                    <div className="text-xs font-semibold text-ui-ink mt-3">{t}</div>
                    <div className="text-[13px] text-ui-muted mt-1">{d}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {view === 'dependencies' && (
            <section className="rounded-3xl border border-ui-accent/25 bg-violet-500/[.025] p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-ui-ink">
                <PackageSearch className="w-5 h-5 text-ui-accent" /> Dependency surface
              </div>
              <div className="text-4xl font-bold text-ui-ink mt-5">{report.signals.dependencyCount}</div>
              <p className="text-xs text-ui-muted mt-2">
                Dependencies detected from repository metadata/config. Use findings above for any
                dependency-specific risks the scanner actually identified.
              </p>
              <div className="mt-5 p-4 rounded-2xl bg-ui-inset border border-ui-line text-[13px] text-ui-muted">
                <AlertTriangle className="w-4 h-4 text-ui-warning inline mr-2" />
                This is static repository analysis, not a live vulnerability database or runtime security
                guarantee.
              </div>
            </section>
          )}
          <section className="tool-card">
            <div className="text-xs font-bold text-ui-ink">Scanner limitations</div>
            <ul className="mt-3 space-y-2">
              {report.limitations.map((x) => (
                <li key={x} className="text-[13px] text-ui-muted">
                  • {x}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
};
const Block = ({ title, text }: { title: string; text: string }) => (
  <div>
    <div className="text-xs uppercase text-ui-muted">{title}</div>
    <p className="text-[13px] text-ui-muted mt-1 leading-5">{text}</p>
  </div>
);
