import { useRef, useState } from 'react';
import { useAuth } from '../../firebase/authContext';
import { askRunMentor, shareWorkspaceRun } from '../../services/workspaceMentor';
import type { WorkspaceModelSelection } from '../../services/workspaceModels';
import type { WorkspaceRun } from '../../services/workspaceRuns';
import { copyTextSafely } from '../../utils/copyText';
import { WorkspaceModelPicker } from '../screens/ModelsWorkspace';
import { Modal } from '../ui/Modal';

const action = 'rounded-xl border border-ui-line bg-ui-panel px-3 py-2 text-sm text-ui-body disabled:opacity-50';
const primary = 'rounded-xl bg-ui-solid px-3 py-2 text-sm font-semibold text-ui-on-solid disabled:opacity-50';

function supportReport(run: WorkspaceRun) {
  const count = (status: string) => run.checks.filter((check) => check.status === status).length;
  return [
    `Run ${run.id}`,
    `Status: ${run.status}`,
    `Checks: ${count('passed')} passed, ${count('failed')} failed, ${count('unavailable')} unavailable`,
  ].join('\n');
}

function SupportDialog({ run, onClose }: { run: WorkspaceRun; onClose: () => void }) {
  const { user } = useAuth();
  const [report, setReport] = useState(() => supportReport(run));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);

  async function send() {
    if (submitting.current || !report.trim() || sent) return;
    submitting.current = true;
    setBusy(true);
    setNotice('');
    try {
      await shareWorkspaceRun(user, run.id, report);
      setSent(true);
      setNotice('The approved report was sent to support.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Support delivery failed.');
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  return <Modal label="Share this run with support" busy={busy} onClose={onClose}>
    <div className="grid gap-4 text-sm text-ui-body">
      <h3 className="text-lg font-semibold text-ui-ink">Share this run with support</h3>
      <p>Edit or remove any detail below. The report starts with a run summary and check counts. Only the preview is sent when you choose Send to support.</p>
      <label className="grid gap-2">
        Report preview
        <textarea className="min-h-44 w-full rounded-xl border border-ui-line bg-ui-inset p-3 font-mono text-xs text-ui-ink" value={report}
          maxLength={30_000} disabled={busy || sent} onChange={(event) => setReport(event.target.value)} />
      </label>
      {notice && <p role="status">{notice}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action} disabled={busy} onClick={onClose}>{sent ? 'Done' : 'Cancel'}</button>
        <button type="button" className={action} disabled={busy || !report.trim()} onClick={async () => {
          const copied = await copyTextSafely(report);
          setNotice(copied ? 'Report copied.' : 'Select and copy the report directly from the preview.');
        }}>Copy report</button>
        {!sent && <button type="button" className={primary} disabled={busy || !report.trim()} onClick={send}>{busy ? 'Sending…' : 'Send to support'}</button>}
      </div>
    </div>
  </Modal>;
}

function RunMentor({ run, onRetry, onRunChanged }: MentorPanelProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<WorkspaceModelSelection | null>(run.selection);
  const [answer, setAnswer] = useState<{ text: string; selection: WorkspaceModelSelection }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const asking = useRef(false);

  async function ask() {
    if (asking.current || !selection) return;
    asking.current = true;
    setBusy(true);
    setError('');
    setAnswer(undefined);
    try {
      const result = await askRunMentor(user, run.id, selection);
      setAnswer({ text: result.answer, selection: result.selection });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Mentor could not answer.');
    } finally {
      asking.current = false;
      setBusy(false);
      onRunChanged();
    }
  }

  return <>
    <button type="button" className={action} aria-expanded={open} onClick={() => setOpen(!open)}>Ask Mentor</button>
    {open && <div className="mt-3 grid gap-3 rounded-2xl border border-ui-line p-4 text-sm text-ui-body">
      <p>The selected model and connection below will receive this run’s task, blueprint context, diff, and check results. Usage counts toward this run.</p>
      <WorkspaceModelPicker value={selection} onChange={setSelection} disabled={busy} />
      <button type="button" className={`${primary} justify-self-start`} disabled={busy || !selection} onClick={ask}>{busy ? 'Asking Mentor…' : 'Send to Mentor'}</button>
      {error && <p role="alert" className="text-ui-danger">{error} Choose another model or <a className="underline" href="/?screen=models">reconnect in Models</a>.</p>}
      {answer && <div className="grid gap-2" aria-live="polite">
        <p className="font-semibold text-ui-ink">Mentor · {answer.selection.modelId}</p>
        <p className="whitespace-pre-wrap break-words">{answer.text}</p>
        <button type="button" className={`${action} justify-self-start`} onClick={() => onRetry(answer.selection, answer.text)}>Approve retry with {answer.selection.modelId}</button>
      </div>}
    </div>}
  </>;
}

type MentorPanelProps = {
  run: WorkspaceRun;
  onRetry: (selection: WorkspaceModelSelection, advisory?: string) => void;
  onRunChanged: () => void;
};

export function MentorPanel(props: MentorPanelProps) {
  const { run } = props;
  const [supportOpen, setSupportOpen] = useState(false);
  const needsHelp = run.status === 'blocked' || run.status === 'review' && run.checks.some((check) => check.status !== 'passed');
  return <aside className="grid justify-items-start gap-2" aria-label="Run guidance and support">
    {needsHelp && <RunMentor key={`${run.id}:${run.selection.connectionId}:${run.selection.modelId}:${run.diff}`} {...props} />}
    <button type="button" className={action} onClick={() => setSupportOpen(true)}>Share this run with support</button>
    {supportOpen && <SupportDialog key={run.id} run={run} onClose={() => setSupportOpen(false)} />}
  </aside>;
}

export default MentorPanel;
