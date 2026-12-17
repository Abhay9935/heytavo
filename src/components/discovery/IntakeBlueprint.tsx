import { useState } from 'react';
import { CalendarDays, Download, Check, ChevronRight, Clipboard, FileText, ListChecks, MessageCircle, Pencil, Plus, X } from 'lucide-react';
import { discoveryTopics } from './intakeQuestions';
import { downloadMarkdown } from '../../utils/projectHandoff';
import { briefText, briefSections, sections, visibleIntakeFacts, type IntakePlan, type PlanItem, type PlanSection } from './projectIntake';

const goalItem = (goal: string): PlanItem => ({ id: 'goal', text: goal, section: 'first', approved: true });

interface BlueprintProps {
  plan: IntakePlan;
  changedId: string;
  disabled: boolean;
  onEdit: (item: PlanItem) => void;
  onAsk: (item: PlanItem) => void;
  onApprove: (id: string) => void;
  onAdd: () => void;
  onClose?: () => void;
}

export function IntakeBlueprint({ plan, changedId, disabled, onEdit, onAsk, onApprove, onAdd, onClose }: BlueprintProps) {
  const [previewId, setPreviewId] = useState('');
  const first = plan.items.find(item => item.approved && item.section === 'first');
  const route = [
    ['Build first', first?.text],
    ['Try the main path', plan.facts?.journey],
    ['Handle exceptions', plan.facts?.exceptions],
    ['Check the result', plan.facts?.success],
  ];
  const actions = (item: PlanItem) => <div className="intake-item-actions">
    <button type="button" disabled={disabled} onClick={() => onEdit(item)} aria-label={`Edit ${item.id === 'goal' ? 'project goal' : item.text}`}><Pencil size={14} aria-hidden="true" />Edit</button>
    <button type="button" disabled={disabled} onClick={() => onAsk(item)} aria-label={`Ask about this: ${item.id === 'goal' ? 'project goal' : item.text}`}><MessageCircle size={14} aria-hidden="true" />Ask about this</button>
  </div>;

  return <>
    <header className="intake-panel-heading">
      <span className="intake-panel-icon"><ListChecks size={20} aria-hidden="true" /></span>
      <h2>Project Blueprint</h2>
      {onClose && <button type="button" className="intake-close" aria-label="Back to chat" onClick={onClose}><X size={22} aria-hidden="true" /></button>}
    </header>
    <div className="intake-plan-scroll">
      {!plan.goal && !plan.history.length ? <div className="intake-plan-empty">
        <img src="/engineer/stack.svg" alt="" />
        <h3>Your blueprint starts here</h3>
        <p>Describe your idea to HeyTavo. Your goals, features, and open questions will appear here as you answer.</p>
      </div> : <>
        <section className="intake-goal" data-highlight={changedId === 'goal'}>
          <h3>Project goal</h3>
          <p>{plan.goal || 'Still to decide'}</p>
          {actions(goalItem(plan.goal))}
        </section>
        <section className="intake-route" aria-label="Draft workflow">
          <h3>Draft workflow</h3>
          <ol>{route.map(([label, value]) => <li key={label} data-known={Boolean(value)}>
            <strong>{label}</strong><span>{value || 'Still to decide'}</span>
          </li>)}</ol>
          <p>Based on your answers. Edit the details here to update the steps.</p>
        </section>
        {plan.audience && <section className="intake-goal intake-fact" data-highlight={changedId === 'audience'}>
          <h3>Intended users</h3><p>{plan.audience}</p>
          {actions({ id: 'audience', text: plan.audience, section: 'first', approved: true })}
        </section>}
        {visibleIntakeFacts(plan).map(([id, value]) => {
          const item: PlanItem = { id: `fact-${id}`, text: value, section: 'first', approved: true, topic: id };
          return <section key={id} className="intake-goal intake-fact" data-highlight={changedId === item.id}>
            <h3>{discoveryTopics[id]}</h3><p>{item.text}</p>
            <span className="intake-item-status">Client statement</span>
            {actions(item)}
          </section>;
        })}
        {(Object.entries(sections) as [PlanSection, string][]).map(([section, label]) => {
          const items = plan.items.filter((item) => item.section === section);
          if (section === 'open' && plan.question && plan.stage !== 'chat') {
            items.push({ id: 'unanswered-question', text: plan.question.text, approved: false, section });
          }
          if (!items.length) return null;
          return <section className="intake-plan-section" key={section} aria-label={label}>
            <h3>{label}</h3>
            {items.map((item) => <article className="intake-plan-item" key={item.id} data-highlight={changedId === item.id}>
              <div className="intake-item-status" data-approved={item.approved}>
                {item.approved ? <><Check size={14} aria-hidden="true" />Agreed</> : section === 'open' && item.source !== 'tavo' ? 'Open decision' : 'Tavo suggestion'}
              </div>
              <p>{item.text}</p>
              {item.preview && <div className="intake-preview">
                <button className="intake-preview-button" type="button" aria-expanded={previewId === item.id}
                  onClick={() => setPreviewId(previewId === item.id ? '' : item.id)}>
                  {item.preview === 'calendar' ? <CalendarDays size={16} aria-hidden="true" /> : <MessageCircle size={16} aria-hidden="true" />}
                  {item.text}<ChevronRight size={14} aria-hidden="true" />
                </button>
                {previewId === item.id && <div className="intake-preview-result">
                  {item.preview === 'whatsapp' ? <>
                    <strong>WhatsApp message preview</strong>
                    <p>Hi! I’d like to book a demo class. What times are available?</p>
                    <small>Preview only. No message will be sent.</small>
                  </> : item.preview === 'calendar' ? <>
                    <strong>Calendar preview</strong>
                    <p>Choose an available time for your demo class.</p>
                    <small>Example slots: 10:00 AM and 2:00 PM.</small>
                  </> : <>
                    <strong>Demo request preview</strong>
                    <p>Name · Email · Preferred day</p>
                    <small>Preview only. No request will be submitted.</small>
                  </>}
                </div>}
              </div>}
              {item.id !== 'unanswered-question' && <div className="intake-item-controls">
                {section !== 'open' && !item.approved && <button type="button" className="intake-inline-accept" disabled={disabled} onClick={() => onApprove(item.id)}><Check size={14} aria-hidden="true" />Use this</button>}
                {item.preview && <button type="button" className="intake-inline-change" disabled={disabled} onClick={() => onEdit(item)}>Change it</button>}
                {actions(item)}
              </div>}
            </article>)}
          </section>;
        })}
        <button type="button" className="intake-add" disabled={disabled} onClick={onAdd}><Plus size={16} aria-hidden="true" />Add an item</button>
      </>}
    </div>
  </>;
}

export function IntakeBrief({ plan, copy, copied }: { plan: IntakePlan; copy: () => void; copied: string }) {
  return <article className="intake-brief">
    <header>
      <span className="intake-panel-icon"><FileText size={20} aria-hidden="true" /></span>
      <h2>Review your Project Blueprint</h2>
      <button type="button" className="intake-paper-button" onClick={() => downloadMarkdown(briefText(plan), 'project-brief.md')}><Download size={16} />Download brief</button>
      <button type="button" className="intake-paper-button" onClick={copy}><Clipboard size={16} aria-hidden="true" />Copy brief</button>
    </header>
    <p role="status" className="intake-copy-status">{copied}</p>
    <section><h3>Goal</h3><p>{plan.goal}</p></section>
    {plan.audience && <section><h3>Audience</h3><p>{plan.audience}</p></section>}
    {briefSections(plan).map((part) => <section key={part.title}>
      <h3>{part.title}</h3><ul>{part.items.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>)}
  </article>;
}
