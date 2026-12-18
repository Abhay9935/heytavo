import { memo, useId, useRef, useState } from 'react';
import {
  Check, ChevronDown, Copy, Cpu, Feather, Layers, Plug, Sparkles, X, Zap,
} from 'lucide-react';
import { mentorModels, type MentorModel } from '../../project/mentorModels';
import { copyTextSafely } from '../../utils/copyText';

export type MentorSource = 'gemini' | 'linked' | 'device';

const modelDetails = {
  'gemini-3.8-flash': { icon: Zap, hint: 'Everyday coding and debugging' },
  'gemini-4-hydrogen': { icon: Layers, hint: 'Architecture and multi-step reasoning' },
  'gemini-3.5-flash-lite': { icon: Feather, hint: 'Short questions and quick edits' },
} satisfies Record<MentorModel, { icon: typeof Zap; hint: string }>;

export function MentorModelPicker({ source, model, select, busy, attached }: {
  source: MentorSource;
  model: MentorModel;
  select: (source: MentorSource, model: MentorModel) => void;
  busy: boolean;
  attached: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const label = source === 'gemini' ? mentorModels[model] : source === 'linked' ? 'Linked model' : 'On-device Mentor';
  const Mark = source === 'gemini' ? Sparkles : source === 'linked' ? Plug : Cpu;
  function choose(id: MentorSource, next = model) {
    dialog.current?.close();
    select(id, next);
  }
  return <>
    <button type="button" className="mentor-picker" aria-haspopup="dialog" disabled={busy}
      aria-label={'Choose model, current selection ' + label}
      onClick={() => {
        dialog.current?.showModal();
        dialog.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
      }}>
      <Mark size={16} aria-hidden="true" /><span>{label}</span><ChevronDown size={15} aria-hidden="true" />
    </button>
    <dialog ref={dialog} className="mentor-dialog" aria-labelledby={title}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div>
        <div className="mentor-dialog-head">
          <h2 id={title}>Choose a model</h2>
          <button type="button" aria-label="Close model picker" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </div>
        <p>Cloud models · No download · Free tier limits</p>
        {(Object.keys(mentorModels) as MentorModel[]).map(id => {
          const {icon: Icon, hint} = modelDetails[id];
          const active = source === 'gemini' && model === id;
          return <button key={id} type="button" className="mentor-choice" aria-pressed={active}
            aria-label={mentorModels[id]} onClick={() => choose('gemini', id)}>
            <Icon size={19} /><span>{mentorModels[id]}<small>{hint}</small></span>
            {active && <Check size={18} />}
          </button>;
        })}
        <p>Other connections</p>
        <button type="button" className="mentor-choice" aria-label="Linked model" aria-pressed={source === 'linked'}
          onClick={() => choose('linked')}>
          <Plug size={19} /><span>Linked model<small>Choose a model available in your workspace</small></span>
          {source === 'linked' && <Check size={18} />}
        </button>
        <button type="button" className="mentor-choice" aria-label="On-device Mentor" aria-pressed={source === 'device'}
          disabled={attached} onClick={() => choose('device')}>
          <Cpu size={19} /><span>On-device Mentor<small>{attached ? 'Remove your screenshot to use text-only chat' : 'Text only · 670 MB first download'}</small></span>
          {source === 'device' && <Check size={18} />}
        </button>
      </div>
    </dialog>
  </>;
}

// A small, theme-aware illustration built from overlapping elliptical paths.
export function MentorMark() {
  const id = useId();
  return <svg className="mentor-mark" aria-hidden="true" viewBox="0 0 144 108" fill="none">
    <defs>
      <linearGradient id={id} x1="0%" y1="10%" x2="100%" y2="100%">
        <stop stopColor="var(--ui-accent)" /><stop offset=".5" stopColor="var(--ui-accent-secondary)" />
        <stop offset="1" stopColor="var(--ui-accent)" />
      </linearGradient>
    </defs>
    <g stroke={'url(#' + id + ')'} strokeWidth="1.2">
      {Array.from({ length: 24 }, (_, i) => <ellipse key={i} cx="72" cy="54" rx="42" ry="28"
        transform={'rotate(' + i * 7.5 + ' 72 54)'} opacity={0.46 + .36 * Math.cos(i / 2)} />)}
    </g>
    <path d="M72 33C75 49 77 51 93 54C77 57 75 59 72 75C69 59 67 57 51 54C67 51 69 49 72 33Z" fill={'url(#' + id + ')'} />
    <g fill="var(--ui-accent)">
      <path d="M115 11Q116 19 123 20Q116 21 115 29Q114 21 107 20Q114 19 115 11M24 67Q25 73 30 74Q25 75 24 81Q23 75 18 74Q23 73 24 67"/>
      <circle cx="126" cy="64" r="1.6"/><circle cx="28" cy="28" r="1.5"/>
    </g>
  </svg>;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [feedback, setFeedback] = useState('');
  return <div className="mentor-code">
    <div><span>{language || 'Code'}</span>
      <button type="button" aria-label="Copy code" onClick={async () => setFeedback(await copyTextSafely(code) ? 'Copied' : 'Select and copy manually')}>
        <Copy size={14} /><span role="status">{feedback || 'Copy code'}</span>
      </button>
    </div>
    <pre tabIndex={0}><code>{code}</code></pre>
  </div>;
}

// Only format text. A model response never becomes executable HTML or a remote image.
export const MentorAnswer = memo(function MentorAnswer({ text }: { text: string }) {
  const blocks = text.split(/^```([^\n`]*)\n([\s\S]*?)^```[ \t]*$/gm);
  return <div className="mentor-answer">{blocks.map((block, i) => {
    if (i % 3 === 1) return null;
    if (i % 3 === 2) return <CodeBlock key={i} code={block} language={blocks[i - 1].trim()} />;
    return block.trim().split('\n').map((line, n) => {
      const heading = /^#{1,6}\s+/.test(line);
      const body = line.replace(/^#{1,6}\s+/, '').replace(/^[-*] /, '• ');
      return <div key={i + '-' + n} className={heading ? 'mentor-subhead' : undefined}>
        {body.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, j) =>
          j % 2 === 0 ? part : part.startsWith('`') ? <code key={j}>{part.slice(1,-1)}</code>
            : <strong key={j}>{part.slice(2,-2)}</strong>)}
      </div>;
    });
  })}</div>;
});
