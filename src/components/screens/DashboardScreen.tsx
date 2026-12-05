import { useEffect, useState, type CSSProperties } from 'react';
import { Activity, ArrowRight, FolderKanban, Layers, Map as MapIcon, Plus } from 'lucide-react';
import { isRealProject } from '../../data/emptyProject';
import { useAuth } from '../../firebase/authContext';
import { resolveScreenId, screenAliases } from '../../navigation/screenRegistry';
import type { Project, ScreenId } from '../../types/blueprint';
import { readActivities } from '../../utils/activityStore';
import { deriveNextAction } from '../../utils/projectIntelligence';
import { readRepositoryReport } from '../../utils/repositoryStorage';

interface DashboardScreenProps {
  projects: Project[];
  activeProject: Project;
  onSelectProject: (project: Project) => void;
  onNavigate: (screen: ScreenId) => void;
}

function roadmapProgress(project: Project) {
  const tasks = project.blueprint.roadmap.flatMap((phase) => phase.tasks);
  return { completed: tasks.filter((task) => task.completed).length, total: tasks.length };
}

const actionClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-ui-line px-4 py-2 text-sm font-medium text-ui-body hover:border-ui-accent/25 hover:text-ui-ink';

export function DashboardScreen({ projects, activeProject, onSelectProject, onNavigate }: DashboardScreenProps) {
  const { user } = useAuth();
  const [, setActivityVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setActivityVersion((version) => version + 1);
    window.addEventListener('devmentor-activity-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('devmentor-activity-changed', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const activities = readActivities(user?.uid).filter((item) => item.type !== 'learning' && item.type !== 'practice');
  const lastActive = new Map<string, number>();
  for (const item of activities) {
    const time = Date.parse(item.createdAt);
    if (item.projectId && Number.isFinite(time) && !lastActive.has(item.projectId)) lastActive.set(item.projectId, time);
  }
  const recency = (project: Project) => Math.max(lastActive.get(project.id) ?? 0, Date.parse(project.updatedAt ?? project.createdAt ?? '') || 0);
  const recent = projects.filter((project) => !project.archived).sort((a, b) => recency(b) - recency(a)).slice(0, 4);
  const activeCount = projects.filter((project) => !project.archived && project.status !== 'completed').length;
  const hasProject = isRealProject(activeProject);
  const progress = hasProject ? roadmapProgress(activeProject) : null;
  const completion = progress?.total ? Math.round(progress.completed * 100 / progress.total) : 0;
  const nextAction = hasProject ? deriveNextAction({
    project: activeProject,
    userId: user?.uid,
    repositoryReport: readRepositoryReport(user?.uid, activeProject.id),
  }) : null;

  const openWorkspace = (project: Project, screen: ScreenId = 'project_overview') => {
    onSelectProject(project);
    onNavigate(screen);
  };

  return (
    <div className="dashboard-page mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ui-ink">Dashboard</h1>
          <p className="mt-1 text-sm text-ui-muted">Pick up where you left off or open a workspace.</p>
        </div>
        <button onClick={() => onNavigate('create_project')} className="app-control app-control-primary px-4">
          <Plus className="size-4" /> New Project
        </button>
      </header>

      <div className="dashboard-summary">
        {hasProject && progress ? (
          <section className="dashboard-panel dashboard-current" aria-labelledby="current-workspace">
            <div className="dashboard-panel-title"><FolderKanban size={17} aria-hidden="true" /> Active workspace</div>
            <h2 id="current-workspace" className="mt-3 break-words text-xl font-semibold">{activeProject.title}</h2>
            {nextAction && <p className="mt-2 text-sm text-ui-muted">{nextAction.why}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={() => openWorkspace(activeProject)} className="app-control app-control-primary">Open workspace <ArrowRight size={16} aria-hidden="true" /></button>
              <button onClick={() => onNavigate('architecture_spec')} className={actionClass}><Layers size={16} aria-hidden="true" /> Blueprint</button>
              <button onClick={() => onNavigate('roadmap')} className={actionClass}>Roadmap</button>
            </div>
            {nextAction && (
              <div className="mt-4 border-t border-ui-line pt-3">
                <p className="text-xs font-semibold text-ui-muted">Suggested next step</p>
                <button onClick={() => onNavigate(nextAction.screen)} className="mt-1 inline-flex items-center gap-2 text-left text-sm font-semibold text-ui-accent hover:underline">
                  {nextAction.title} <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="dashboard-panel dashboard-current">
            <div className="dashboard-panel-title"><FolderKanban size={17} aria-hidden="true" /> Active workspace</div>
            <h2 className="mt-3 text-xl font-semibold">Start your first workspace</h2>
            <p className="mt-2 max-w-xl text-sm text-ui-muted">Create a project to turn your idea into requirements, a blueprint, and a build roadmap.</p>
            <button onClick={() => onNavigate('create_project')} className="app-control app-control-primary mt-4">Plan a project <ArrowRight size={16} aria-hidden="true" /></button>
          </section>
        )}

        <section className="dashboard-panel" aria-labelledby="roadmap-progress">
          <h2 id="roadmap-progress" className="dashboard-panel-title"><MapIcon size={17} aria-hidden="true" /> Roadmap progress</h2>
          <div className="dashboard-progress">
            {progress && progress.total > 0 && (
              <div className="dashboard-meter" style={{ '--progress-angle': `${completion * 3.6}deg` } as CSSProperties} aria-hidden="true">
                <strong>{completion}%</strong>
              </div>
            )}
            <div>
              <strong className="text-xl font-semibold">{progress ? `${progress.completed} / ${progress.total}` : 'No tasks yet'}</strong>
              {progress && <p className="text-sm text-ui-muted">Roadmap tasks complete</p>}
              <p className="mt-2 text-sm text-ui-muted">{activeCount} active {activeCount === 1 ? 'project' : 'projects'}</p>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="dashboard-panel" aria-labelledby="recent-workspaces">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="recent-workspaces" className="text-base font-semibold text-ui-ink">Recent workspaces</h2>
            <button onClick={() => onNavigate('projects')} className="text-sm text-ui-accent hover:text-ui-ink">All workspaces</button>
          </div>
          {recent.length > 0 ? (
            <ul className="mt-3 divide-y divide-ui-line">
              {recent.map((project) => {
                const { completed, total } = roadmapProgress(project);
                return (
                  <li key={project.id}>
                    <button onClick={() => openWorkspace(project)} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-ui-hover">
                      <FolderKanban className="size-4 shrink-0 text-ui-accent" />
                      <span className="min-w-0 flex-1 truncate text-sm text-ui-ink">{project.title}</span>
                      <span className="shrink-0 text-xs text-ui-muted">{completed}/{total} tasks</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-ui-muted">No recent workspaces.</p>}
        </section>

        <section className="dashboard-panel" aria-labelledby="development-activity">
          <h2 id="development-activity" className="flex items-center gap-2 text-base font-semibold text-ui-ink"><Activity className="size-4 text-ui-accent-secondary" /> Development activity</h2>
          {activities.length > 0 ? (
            <ul className="mt-3 divide-y divide-ui-line">
              {activities.slice(0, 5).map((item) => {
                const project = projects.find((candidate) => candidate.id === item.projectId);
                const destination = item.screen && !Object.hasOwn(screenAliases, item.screen) ? resolveScreenId(item.screen) : null;
                return (
                  <li key={item.id} className="py-2.5">
                    {project && destination ? (
                      <button onClick={() => openWorkspace(project, destination)} className="text-left text-sm text-ui-ink hover:text-ui-accent">{item.title}</button>
                    ) : <p className="text-sm text-ui-ink">{item.title}</p>}
                    <p className="mt-1 text-xs text-ui-muted">{[project?.title, new Date(item.createdAt).toLocaleString()].filter(Boolean).join(' · ')}</p>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-ui-muted">Project updates, roadmap changes, and verification activity will appear here.</p>}
        </section>
      </div>
    </div>
  );
}
