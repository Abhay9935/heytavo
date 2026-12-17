import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Copy, Download, RotateCcw } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import type { projectEvidence } from '../../project/projectEvidence';
import { projectWorkflow, type WorkflowStep } from '../../project/projectWorkflow';
import { projectLink, promptFor } from '../../project/projectJourney';
import { guidedPrompt } from '../../project/promptBrief';
import { copyTextSafely } from '../../utils/copyText';
import '../../styles/workflow-chart.css';

// Standalone printable snapshot. Only plan text goes into the file. Leave out
// observations, mentor notes, source files, account identifiers and chat.
function downloadChart(title: string, steps: WorkflowStep[], current: WorkflowStep) {
  const doc = document.implementation.createHTMLDocument(title + ' • HeyTavo workflow');
  const css = doc.createElement('style');
  css.textContent = 'body{font:16px/1.55 system-ui;color:#132540;max-width:780px;margin:3em auto;padding:1em}h2{font-size:1.15em}article{padding:1em 1.4em;border:1px solid #ccd8ee;border-left:4px solid #365ddf;border-radius:12px;break-inside:avoid}b{font-size:14px;color:#2245b5}p{overflow-wrap:anywhere}aside{font-size:24px;margin-left:1em;color:#365ddf}@media print{body{margin:0;font-size:12px}}';
  const charset = doc.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  const viewport = doc.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width, initial-scale=1';
  doc.head.prepend(charset, viewport);
  doc.head.append(css);
  doc.documentElement.lang = 'en';
  const add = (parent: HTMLElement, tag: string, value: string) => {
    const node = doc.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  };
  add(doc.body, 'b', 'HEYTAVO  /  PROJECT WORKFLOW   •   ' + new Date().toLocaleDateString());
  add(doc.body, 'h1', title);
  add(doc.body, 'p', 'Saved progress at download time. If a check fails, record the result in HeyTavo, fix the issue and repeat that check.');
  steps.forEach((step, i) => {
    if (i) add(doc.body, 'aside', '↓');
    const card = add(doc.body, 'article', '');
    add(card, 'b', [i+1, step.stage, step.done ? 'Recorded complete' : step === current ? 'Next step' : step.blocker ? 'Needs attention' : 'To do'].join('   •   '));
    add(card, 'h2', step.title);
    const list = add(card, 'ol', '');
    step.guidance.forEach(value => add(list, 'li', value));
    add(card, 'b', 'What to check');
    const checks = add(card, 'ul', '');
    step.checks.forEach(value => add(checks, 'li', value));
    add(card, 'p', 'In HeyTavo → ' + step.action);
  });
  const a = document.createElement('a');
  a.download = 'HeyTavo-' + (title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'Project') + '-workflow.html';
  a.href = URL.createObjectURL(new Blob(['<!doctype html>', doc.documentElement.outerHTML], { type: 'text/html;charset=utf-8' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function ProjectWorkflow({ project, evidence }: { project: Project; evidence: ReturnType<typeof projectEvidence> }) {
  const { steps, current, tool, plan } = projectWorkflow(project, evidence);
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const step = steps.find(s => s.id === selected) || current;
  const position = steps.indexOf(step);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const list = nav.current;
    const active = list?.querySelector<HTMLButtonElement>('[aria-pressed=true]');
    if (!list || !active) return;
    if (active.offsetTop < list.scrollTop || active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
  }, [position]);
  const choose = (id: string) => { setSelected(id); setMessage(''); };
  const prompt = step.milestone ? promptFor(project, step.milestone).text :
    step.task ? guidedPrompt(project, plan, step.task) : '';
  const previous = steps.slice(0, position).find(s => !s.done);
  return <section className="workflow-chart my-workflow" aria-label="Your project workflow">
    <div className="flow-heading">
      <div><span className="flow-eyebrow">{steps.filter(s => s.done).length} steps recorded · {tool}</span><h2>Workflow for {project.title}</h2></div>
      <button className="flow-download" onClick={() => downloadChart(project.title, steps, current)}><Download size={15}/> Download my chart</button>
    </div>
    <div className="workflow-map">
      <nav ref={nav} aria-label="Steps for this project">
        {steps.map((entry, index) => <button type="button" key={entry.id} aria-current={entry === current ? 'step' : undefined}
          aria-pressed={entry === step} onClick={() => choose(entry.id)}>
          <span>{entry.done ? <Check size={15}/> : entry.blocker ? <RotateCcw size={15}/> : index+1}</span>
          <div><small>{entry.stage}{entry === current ? ' · Next' : entry.done ? ' · Recorded' : entry.blocker ? ' · Retry' : ''}</small>{entry.title}</div>
        </button>)}
      </nav>
      <article aria-live="polite">
        <div className="flow-heading"><span className="flow-eyebrow">Step {position+1} of {steps.length} · {step.stage}</span>
          {step !== current && <button className="flow-download" onClick={() => choose('')}>Back to next step</button>}</div>
        <h3>{step.title}</h3>
        {step.blocker && <p className="flow-blocker">Needs attention · {step.blocker}</p>}
        {previous && !step.done && !step.blocker && <button className="flow-download" onClick={() => choose(previous.id)}>Earlier step to review · {previous.title}</button>}
        <ol>{step.guidance.map((line,i) => <li key={i}>{line}</li>)}</ol>
        <div className="flow-tests">
          <strong>{step.id === 'scope' ? 'Decisions to review' : 'What to check'}</strong>
          <ul>{step.checks.map((line,i) => <li key={i}>{line}</li>)}</ul>
          {step.milestone && <p>Failed? Save the observation on the roadmap, use the repair prompt and repeat these checks.</p>}
        </div>
        <div className="flow-choice">
          <a href={step.href}>{step.action} <ArrowRight size={15}/></a>
          {prompt && <button onClick={async () => setMessage(await copyTextSafely(prompt) ? 'Copied. Review it in ' + tool + ' before running it.' : 'Open the prompt below and select its text.')}><Copy size={14}/> Copy {step.blocker ? 'next' : 'build'} prompt</button>}
          <a href={projectLink(project, 'ai_copilot', step.milestone?.id)}>Ask Tavo AI</a>
        </div>
        {message && <p role="status">{message}</p>}
        {prompt && <details><summary>Review generated prompt</summary><pre>{prompt}</pre></details>}
        <div className="flow-heading flow-controls">
          <button disabled={!position} onClick={() => choose(steps[position-1].id)}><ChevronUp size={16}/> Previous</button>
          <button disabled={position===steps.length-1} onClick={() => choose(steps[position+1].id)}>Preview next <ChevronDown size={16}/></button>
        </div>
      </article>
    </div>
    <p className="flow-caption">Steps follow your blueprint. Previewing a step leaves your progress unchanged. Download the plan as a printable HTML file.</p>
  </section>;
}
