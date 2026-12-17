import { ProjectWorkflow } from './ProjectWorkflow';
import { projectWorkflow } from '../../project/projectWorkflow';
import { useEffect, useState } from 'react';
import { ArrowRight, Flag, ListChecks, Rocket, Wrench } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { projectLink } from '../../project/projectJourney';
import { projectEvidence } from '../../project/projectEvidence';
import { deploymentStatusKey, qaStatusKey, readStatusMap } from '../../utils/projectIntelligence';
import '../../styles/project-pulse.css';

export function ProjectPulse({ project, view }: { project: Project; view: 'overview' | 'dashboard' | 'doctor' | 'launch' | 'build' }) {
  const { user } = useAuth();
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh(v => v + 1);
    window.addEventListener('devmentor-project-state-changed', update);
    return () => window.removeEventListener('devmentor-project-state-changed', update);
  }, []);
  const qa = user ? readStatusMap(qaStatusKey(user.uid, project.id)) : {};
  const deploy = user ? readStatusMap(deploymentStatusKey(user.uid, project.id)) : {};
  const e = projectEvidence(project, qa, deploy);
  if (view === 'overview') return <ProjectWorkflow key={project.id} project={project} evidence={e}/>;
  const { current } = projectWorkflow(project, e);
  const progress = [
    { label: 'Milestones', count: e.complete.length, total: e.items.length, icon: Flag, link: projectLink(project, 'roadmap') },
    { label: 'Tests passed', count: e.passed, total: e.tests.length, icon: ListChecks, link: projectLink(project, 'testing', 'workspace') },
    { label: 'Launch checks', count: e.done, total: e.checklist.length, icon: Rocket, link: projectLink(project, 'deployment', 'workspace') },
  ];
  return <><section className="project-pulse" aria-label="Project progress">
    <div className="pulse-heading">
      <div>
        <span className="pulse-kicker"><Wrench size={15}/>{current.blocker ? 'Needs attention' : 'Up next'} · {current.stage}</span>
        <h2>{current.title}</h2>
        {current.blocker && <p>{current.blocker}</p>}
      </div>
      <a className="app-control app-control-primary" href={view === 'build' ? projectLink(project, 'project_overview') : current.href}>{view === 'build' ? 'Open my workflow' : current.action} <ArrowRight size={16}/></a>
    </div>
    {view !== 'build' && <>
      <div className="pulse-tracks">
        {progress.map(({ label, count, total, icon: Icon, link }) =>
          <a key={label} href={link}><span><Icon size={16}/>{label}<b>{total ? count + ' / ' + total : '—'}</b></span>
            <progress value={count} max={total || 1} aria-label={label}/></a>)}
      </div>
      <div className="pulse-footer">
        <span>Recorded progress · {e.failures.length} failed · {e.pending} untested · {e.decisions.length} open decisions</span>
        <a href={projectLink(project, 'maintenance')}>Maintenance · {e.issues.length} open</a>
      </div>
    </>}
    {(view === 'doctor' || view === 'launch') && <div className="pulse-findings">
      {e.decisions.slice(0, 3).map(d => <a href={projectLink(project, 'architecture_spec', d.id)} key={d.id}>Review decision · {d.text}</a>)}
      {e.failures.slice(0, 3).map(t => <a href={projectLink(project, 'testing', t.id)} key={t.id}>Retest · {t.title}</a>)}
      {view === 'launch' && <p>Before publishing, save a rollback version. On the deployed site, repeat this check with test data — {e.items[0]?.checks[0] || 'Open the main screen in a fresh session.'} If it fails, restore the previous version and log the issue in Maintenance.</p>}
      <small>These are saved observations and checklist entries. No live tests run here.</small>
    </div>}
  </section>
    {view === 'dashboard' && <ProjectWorkflow key={project.id} project={project} evidence={e}/>}
  </>;
}
