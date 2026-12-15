import { useState } from 'react';
import { ArrowRight, CircleCheck, CircleX, FlaskConical, Sparkles } from 'lucide-react';

const phases = [
  {
    title: 'Build the Field Notes route',
    detail: 'The OpenAI connection proposes the case study route from the Studio North blueprint. The acceptance checks cover published, missing, and unpublished case studies.',
    action: 'Run acceptance checks',
    icon: FlaskConical,
  },
  {
    title: 'The unpublished case study check failed',
    detail: 'The draft Field Notes route returned 200. The visitor check expected 404. The published and missing case study checks passed.',
    action: 'Ask Mentor with Anthropic',
    icon: CircleX,
  },
  {
    title: 'Mentor reviews the failed check',
    detail: 'The visitor test shows that the route looks up a case study by slug alone. Add the published status to the query and rerun the same three checks.',
    action: 'Approve retry',
    icon: Sparkles,
  },
  {
    title: 'Review the fix and passing checks',
    detail: 'The refreshed diff filters by slug and published status. Published, missing, and unpublished case study checks all passed. Review the change before applying it to the branch.',
    action: 'Restart demo',
    icon: CircleCheck,
  },
];

export function BuildLoopDemo() {
  const [step, setStep] = useState(0);
  const phase = phases[step];
  const Icon = phase.icon;
  return <div className="engineer-demo engineer-loop">
    <div className="engineer-demo-bar"><span>Studio North · Field Notes</span><span>Demo data</span></div>
    <div className="engineer-demo-preview">
      <div aria-live="polite">
        <h3><Icon size={20} aria-hidden="true" /> {phase.title}</h3>
        <p>{phase.detail}</p>
        {step === 3 && <pre className="engineer-loop-diff" aria-label="Reviewed sample diff"><code>
          <span>{'- findCaseStudy({ slug })'}</span>
          <span>{'+ findCaseStudy({ slug, published: true })'}</span>
        </code></pre>}
      </div>
      <button className="engineer-demo-button" type="button" onClick={() => setStep((current) => (current + 1) % phases.length)}>
        {phase.action} <ArrowRight size={16} aria-hidden="true" />
      </button>
    </div>
  </div>;
}
