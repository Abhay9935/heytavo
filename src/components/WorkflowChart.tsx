import { useState } from 'react';
import { ArrowRight, BookOpenCheck, ClipboardCheck, Download, Hammer, Lightbulb, RefreshCw, Rocket, Wrench } from 'lucide-react';
import '../styles/workflow-chart.css';

const steps = [
  ['Idea', Lightbulb, 'create_project', 'Describe one outcome', 'Say who needs what and why. Answer the follow-up questions, edit the first action and leave uncertain decisions open.', 'Students need to book a camera for a class project.', 'Project chat'],
  ['Blueprint', BookOpenCheck, 'architecture_spec', 'Agree on the first release', 'Check the audience, permissions and first feature. Move extras to later, approve the plan, choose a coding tool and sign in to save.', 'Students request a time. Only lab staff may approve it.', 'Review scope'],
  ['Build', Hammer, 'roadmap', 'Build one milestone', 'Open the current milestone, generate its prompt and review it. Paste it into your coding tool. Come back with the result.', 'Build the request form for camera C7. Leave reminders for later.', 'Open milestone'],
  ['Test', ClipboardCheck, 'testing', 'Compare expected and actual results', 'Use sample data. Try a normal case and a failure case. Save the observation on the roadmap, then record each test result under Verify.', 'Ask two staff members to approve overlapping requests for C7. Only one should succeed.', 'Open test queue'],
  ['Fix', RefreshCw, 'roadmap', 'If a check fails, repair and retest', 'Save what happened on the milestone. Review the repair prompt with your coding tool or Tavo AI. Repeat the same check. If blocked, save what is missing.', 'Both requests were approved. Fix the availability check and repeat with the same times.', 'Review attempt'],
  ['Launch', Rocket, 'deployment', 'Release when the checks pass', 'Review unresolved issues, complete the launch checklist and prepare a rollback. Deploy with your host and try the main flow on the live URL.', 'Check one request and staff approval using test accounts on the live site.', 'Launch checklist'],
  ['Maintain', Wrench, 'maintenance', 'Keep a release history', 'Log the version, check the main workflow after updates and record problems. Return to the failed step, retest and save the resolution.', 'Record which release fixed the duplicate approval and how you checked it.', 'Open log'],
] as const;

export function WorkflowChart() {
  const [selected, select] = useState<number>();
  const active = selected ?? 0;
  const [label, Icon, , title, detail, example] = steps[active];
  return <section className="workflow-chart" aria-label="How to use HeyTavo">
    <div className="flow-heading"><h2>Example workflow · Camera booking</h2>
      <a href="/HeyTavo-Workflow.pdf" download><Download size={15}/> Download sample chart</a>
    </div>
    <ol>{steps.map(([name, Mark], index) => <li key={name}>
      <button type="button" aria-pressed={active === index} onClick={() => select(index)}>
        <Mark size={20} aria-hidden="true"/><span>{index + 1}. {name}</span>
      </button>
      {index < steps.length - 1 && <ArrowRight className="flow-arrow" size={16} aria-hidden="true"/>}
    </li>)}</ol>
    <div className="flow-explain" aria-live="polite">
      <div><span className="flow-eyebrow"><Icon size={16}/> {label} · Step {active + 1} of 7</span>
        <h3>{title}</h3><p>{detail}</p>
        <a href="?screen=create_project">Start your project <ArrowRight size={15}/></a>
      </div>
      <div><strong>Camera booking example</strong><p>{example}</p>
        <div className="flow-choice">
          {active === 3 ? <><button onClick={() => select(4)}>Failed → Fix</button><button onClick={() => select(5)}>Passed → Launch</button></>
          : <button onClick={() => select(active === 4 || active === 6 ? 3 : active + 1)}>
            {active === 4 || active === 6 ? '↩ Test again' : 'Next → ' + steps[active + 1][0]}</button>}
        </div>
      </div>
    </div>
  </section>;
}
