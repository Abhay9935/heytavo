import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { projectLink, promptFor, readJourney, type SavedPrompt } from '../../project/projectJourney';
import type { Project } from '../../types/blueprint';
import { session } from '../../utils/browserStorage';
import { copyTextSafely } from '../../utils/copyText';

export function readPromptDraft(key: string): SavedPrompt | null {
  try {
    const value = JSON.parse(session.getItem(key) || 'null');
    return typeof value?.text === 'string' && typeof value?.source === 'string' ? value : null;
  } catch {
    return null;
  }
}

export function MasterPrompt({ project }: { project: Project }) {
  const [copied, setCopied] = useState('');
  const [manual, setManual] = useState(false);
  const generated = promptFor(project);
  const draft = readPromptDraft(`heytavo_prompt_draft:${project.ownerId}:${project.id}:project`);
  const saved = draft || readJourney(project).prompts.project;
  const stale = saved && saved.source !== generated.source;
  const text = saved && !stale ? saved.text : generated.text;
  const needsReview = stale && saved.text !== saved.base;
  async function copy() {
    if (await copyTextSafely(text)) {
      setCopied(text);
      setManual(false);
    } else setManual(true);
  }
  return (
    <section className="mt-4 min-w-0 rounded-2xl border border-ui-accent/30 bg-ui-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="font-semibold text-ui-ink">Master prompt</h2>
          <p className="mt-1 text-sm text-ui-muted">
            {needsReview ? 'The blueprint changed. Review your saved edits before copying.' :
              'Paste this into your coding tool to build the full first release. Use section prompts for individual changes.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <a className="text-ui-accent underline underline-offset-4" href={projectLink(project, 'prompt_generator')}>
            {needsReview ? 'Review changes' : 'Review or edit'}
          </a>
          {!needsReview && <button type="button" disabled={!text.trim()} aria-label="Copy master prompt" onClick={copy}
            className="journey-primary inline-flex items-center gap-2 rounded-xl bg-ui-solid px-4 py-3 font-semibold text-ui-on-solid disabled:opacity-50">
            {copied === text ? <Check size={16}/> : <Copy size={16}/>}
            <span aria-live="polite">{copied === text ? 'Master prompt copied' : 'Copy master prompt'}</span>
          </button>}
        </div>
      </div>
      {manual && <>
        <p role="status">Select the text below and copy it manually.</p>
        <textarea aria-label="Master prompt to copy" className="w-full bg-ui-inset p-3" readOnly rows={6} value={text} onFocus={e => e.target.select()}/>
      </>}
    </section>
  );
}
