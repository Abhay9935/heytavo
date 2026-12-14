import type { Project } from '../types/blueprint';
import type { NextActionRecommendation } from '../utils/projectIntelligence';
import { useRef, useState } from 'react';
import { Copy, Download, Files, X } from 'lucide-react';
import { copyTextSafely } from '../utils/copyText';
import { downloadMarkdown, projectHandoff } from '../utils/projectHandoff';

type Props = { project: Project; next: NextActionRecommendation };

export function ProjectHandoff({ project, next }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  return <>
    <button className="app-control" onClick={() => {
      setText(projectHandoff(project, next));
      setStatus('');
      dialog.current?.showModal();
    }}><Files size={16} /> Project handoff</button>
    <dialog className="handoff" ref={dialog} aria-labelledby="handoff-title">
      <div className="flex items-center justify-between">
        <h2 id="handoff-title" className="text-xl font-bold tracking-tight">Project handoff</h2>
        <button className="app-control" aria-label="Close handoff" onClick={() => dialog.current?.close()}><X size={17}/></button>
      </div>
      <p className="my-4 text-sm text-ui-muted">Review this summary before sharing it with a teammate or coding assistant. Edits only affect this copy.</p>
      <textarea aria-label="Handoff summary" value={text} onChange={event => {setText(event.target.value); setStatus('');}} />
      <p className="min-h-7 text-sm text-ui-muted" role="status">{status}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button disabled={!text.trim()} className="app-control" onClick={() => downloadMarkdown(text, 'heytavo-handoff.md')}><Download size={16} /> Download .md</button>
        <button disabled={!text.trim()} className="app-control app-control-primary" onClick={async () => setStatus(await copyTextSafely(text) ? 'Copied to clipboard.' : 'Select the summary and copy it manually.')}><Copy size={16}/> Copy handoff</button>
      </div>
    </dialog>
  </>;
}
