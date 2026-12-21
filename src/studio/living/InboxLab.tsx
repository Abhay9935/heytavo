import { useState } from 'react';
import type { Project } from '../../types/blueprint';
import { stageRequest } from '../Checks';
import type { DraftFile } from '../files';
import { Simulator } from './Simulator';
import './living.css';

type Report = {
  steps: { label: string; expected: number; actual: number; ms: number }[];
  preserved: boolean;
  passed: boolean;
};
export function InboxLab({ project, files }: { project: Project; files: DraftFile[] }) {
  const [open, toggle] = useState(false);
  const [report, setReport] = useState<Report>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function simulate() {
    setBusy(true);
    setReport(undefined);
    setMessage('');
    try {
      const data = await stageRequest(project.id + '/simulate', {});
      if (!Array.isArray(data.steps) || data.steps.length !== 6)
        throw Error('Unexpected report from staging.');
      setReport(data);
    } catch {
      setMessage(
        'Inbox checks need a saved project and staging with simulation support. Check the connection or retry shortly.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="living-studio" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Simulate visitors and inspect inbox code</summary>
      {open && (
        <div className="ls-column">
          <p>
            Exercise the inbox API in an isolated SQLite database or a rolled-back PostgreSQL transaction. The
            scenario checks duplicate requests and conflicting decisions. Your records stay separate.
          </p>
          <button type="button" className="ls-primary" disabled={busy} onClick={simulate}>
            {busy ? 'Checking…' : 'Run inbox scenario'}
          </button>
          {message && <p role="alert">{message}</p>}
          {report && (
            <div role="status">
              <strong>{report.passed ? 'All six checks passed' : 'Review failed checks'}</strong>
              {report.steps.map((s) => (
                <p key={s.label}>
                  {s.label} · HTTP {s.actual} (expected {s.expected}) · {s.ms} ms
                </p>
              ))}
              <p>
                {report.preserved
                  ? 'One declined request remained.'
                  : 'The final database state was unexpected.'}
              </p>
            </div>
          )}
          <p>
            Node export source map · staff and visitor controls are shown together for inspection. Use
            fictional data only.
          </p>
          <Simulator inspect inbox project={project} files={files} />
        </div>
      )}
    </details>
  );
}
