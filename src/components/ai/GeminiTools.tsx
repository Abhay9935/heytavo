import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink, Sparkles } from 'lucide-react';
import { defaultMentorModel, mentorModels, rewriteInstruction, type MentorModel } from '../../project/mentorModels';
import { describeAIFailure } from '../../utils/aiFailure';
import { copyTextSafely } from '../../utils/copyText';
import '../../styles/gemini-tools.css';

export function GeminiPicker({ model, change, disabled }: {
  model: MentorModel;
  change: (model: MentorModel) => void;
  disabled: boolean;
}) {
  return <select className="gemini-model" aria-label="Gemini model" value={model} disabled={disabled}
    onChange={event => change(event.target.value as MentorModel)}>
    {Object.entries(mentorModels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
  </select>;
}

export function geminiError(error: unknown) {
  const failure = describeAIFailure(error);
  if (failure.kind === 'app-check') return 'Firebase could not verify this site. The owner can check the reCAPTCHA domain settings. Your draft is still available.';
  if (failure.kind === 'quota') return 'Gemini has reached its request limit. Try again later.';
  if (failure.kind === 'model') return 'This model is unavailable. Choose another Gemini model and retry.';
  if (failure.kind === 'response') return 'Gemini did not return a complete answer. Try a narrower request.';
  if (failure.kind === 'input') return 'Gemini could not read this input. Shorten it and retry.';
  return failure.message.replace('before tutoring can answer', 'before Gemini can answer');
}

const chatSites = [
  ['ChatGPT', 'https://chatgpt.com/'],
  ['Gemini', 'https://gemini.google.com/app'],
  ['Claude', 'https://claude.ai/new'],
];

// No project data in URLs, navigation requests or clipboard until the user
// explicitly chooses to copy. The destination is opened separately.
export function ChatHandoff({ text, rewrite = false, expanded = false }: {
  text: string; rewrite?: boolean; expanded?: boolean;
}) {
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(expanded);
  useEffect(() => { if (expanded) setOpen(true); }, [expanded]);
  useEffect(() => setNotice(''), [text]);
  const prompt = rewrite ? rewriteInstruction + '\n\nDRAFT TO IMPROVE\n' + text : text;
  return <details className="chat-handoff" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Use another AI chat</summary>
    {open && <>
      <p>Review the text, copy it, then paste it in your preferred chat. No attachments or messages are sent automatically. Each service has its own limits.</p>
      <textarea aria-label="Text to copy into another chat" readOnly rows={5} value={prompt} onFocus={event => event.target.select()} />
      <div className="gemini-actions">
        <button className="tool-button" type="button" onClick={async () => {
          setNotice(await copyTextSafely(prompt) ? 'Copied. Paste the text in your chosen chat.' : 'Select the text above and copy it manually.');
        }}><Copy size={15} />{rewrite ? 'Copy rewrite request' : 'Copy with project context'}</button>
        {chatSites.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name}<ExternalLink size={13} aria-hidden="true" /></a>)}
      </div>
      {notice && <div role="status">{notice}</div>}
    </>}
  </details>;
}

type Props = { draft: string; onApply?: (text: string) => void; disabled?: boolean };

export function PromptRefiner(props: Props) {
  // A new draft invalidates both an earlier preview and any pending request.
  return <Rewrite key={props.draft} {...props} />;
}

function Rewrite({ draft, onApply, disabled }: Props) {
  const [model, setModel] = useState<MentorModel>(defaultMentorModel);
  const [result, setResult] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function refine() {
    if (request.current || disabled) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setFailed(false);
    setNotice('');
    try {
      const { refineWithGemini } = await import('../../firebase/aiLogicService');
      controller.signal.throwIfAborted();
      const reply = await refineWithGemini(draft, model, controller.signal);
      if (!controller.signal.aborted) setResult(reply.text);
    } catch (error) {
      setFailed(!controller.signal.aborted);
      setNotice(controller.signal.aborted ? 'Stopped. Your draft is unchanged.' :
        geminiError(error) + ' You can still copy the original prompt.');
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  if (!draft.trim()) return null;
  return <div className="prompt-refiner">
    {result ? <>
      <strong>{mentorModels[model]} · Review the rewrite</strong>
      <pre tabIndex={0}>{result}</pre>
      <div className="gemini-actions">
        {onApply && <button type="button" disabled={disabled} onClick={() => onApply(result)}>Use rewrite</button>}
        <button type="button" onClick={async () => setNotice(await copyTextSafely(result) ? 'Rewrite copied.' : 'Select and copy the rewrite above.')}>
          <Copy size={15} /> Copy rewrite
        </button>
        <button type="button" onClick={() => { setResult(''); setNotice(''); }}>Keep original</button>
      </div>
    </> : <>
      <div className="gemini-actions">
        <GeminiPicker model={model} change={value => { setModel(value); setNotice(''); }} disabled={busy || !!disabled} />
        {busy ? <button type="button" onClick={() => request.current?.abort()}>Stop</button> :
          <button type="button" className="gemini-improve" onClick={refine} disabled={disabled || draft.length > 30000}>
            <Sparkles size={16} /> Improve with Gemini
          </button>}
      </div>
      <small>{draft.length > 30000 ? 'Shorten this prompt to 30,000 characters to use Gemini.' :
        'Improving sends this prompt to Google. Free-tier inputs may be used to improve models. Leave out private data.'}</small>
    </>}
    {(busy || notice) && <div role="status">{busy ? 'Rewriting your prompt…' : notice}</div>}
    {!result && !busy && <ChatHandoff text={draft} rewrite expanded={failed} />}
  </div>;
}
