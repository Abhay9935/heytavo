import { useEffect, useRef, useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { defaultMentorModel, mentorModels, type MentorModel } from '../../project/mentorModels';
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
  if (failure.kind === 'quota') return 'Gemini has reached its request limit. Try again later.';
  if (failure.kind === 'model') return 'This model is unavailable. Choose another Gemini model and retry.';
  if (failure.kind === 'response') return 'Gemini did not return a complete answer. Try a narrower request.';
  if (failure.kind === 'input') return 'Gemini could not read this input. Shorten it and retry.';
  return failure.message.replace('before tutoring can answer', 'before Gemini can answer');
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
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function refine() {
    if (request.current || disabled) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice('');
    try {
      const { refineWithGemini } = await import('../../firebase/aiLogicService');
      controller.signal.throwIfAborted();
      const reply = await refineWithGemini(draft, model, controller.signal);
      if (!controller.signal.aborted) setResult(reply.text);
    } catch (error) {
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
  </div>;
}
