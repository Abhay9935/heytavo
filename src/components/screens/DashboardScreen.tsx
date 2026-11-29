import { useEffect, useState } from 'react';
import { Activity, ArrowRight, FolderKanban, Layers, Plus } from 'lucide-react';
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

const actionClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:border-violet-400/40 hover:text-white';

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
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">{activeCount} active {activeCount === 1 ? 'project' : 'projects'}</p>
        </div>
        <button onClick={() => onNavigate('create_project')} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500">
          <Plus className="size-4" /> New Project
        </button>
      </header>

      {hasProject && progress ? (
        <section className="glass-panel rounded-2xl p-5 sm:p-6" aria-labelledby="current-workspace">
          <p className="text-sm text-slate-400">Active workspace</p>
          <h2 id="current-workspace" className="mt-1 break-words text-xl font-semibold text-white">{activeProject.title}</h2>
          <p className="mt-2 text-sm text-slate-400">{progress.completed} of {progress.total} roadmap tasks complete</p>
          {progress.total > 0 && <progress aria-label="Active workspace roadmap progress" className="mt-2 block h-2 w-full max-w-md accent-violet-500" max={progress.total} value={progress.completed} />}
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => openWorkspace(activeProject)} className={actionClass}>Open workspace <ArrowRight className="size-4" /></button>
            <button onClick={() => onNavigate('architecture_spec')} className={actionClass}><Layers className="size-4" /> Blueprint</button>
            <button onClick={() => onNavigate('roadmap')} className={actionClass}>Roadmap</button>
          </div>
          {nextAction && (
            <div className="mt-4 border-t border-white/8 pt-4">
              <p className="text-xs text-slate-400">Suggested next step</p>
              <button onClick={() => onNavigate(nextAction.screen)} className="mt-1 text-left text-sm font-medium text-violet-300 hover:text-white">
                {nextAction.title} →
              </button>
              <p className="mt-1 text-sm text-slate-400">{nextAction.why}</p>
            </div>
          )}
        </section>
      ) : (
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Start your first workspace</h2>
          <p className="mt-2 text-sm text-slate-400">Create a project to turn your idea into requirements, a blueprint, and a build roadmap.</p>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="glass-panel rounded-2xl p-5" aria-labelledby="recent-workspaces">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="recent-workspaces" className="text-base font-semibold text-white">Recent workspaces</h2>
            <button onClick={() => onNavigate('projects')} className="text-sm text-violet-300 hover:text-white">All workspaces</button>
          </div>
          {recent.length > 0 ? (
            <ul className="mt-3 divide-y divide-white/8">
              {recent.map((project) => {
                const { completed, total } = roadmapProgress(project);
                return (
                  <li key={project.id}>
                    <button onClick={() => openWorkspace(project)} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-white/5">
                      <FolderKanban className="size-4 shrink-0 text-violet-300" />
                      <span className="min-w-0 flex-1 truncate text-sm text-slate-100">{project.title}</span>
                      <span className="shrink-0 text-xs text-slate-400">{completed}/{total} tasks</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-400">No recent workspaces.</p>}
        </section>

        <section className="glass-panel rounded-2xl p-5" aria-labelledby="development-activity">
          <h2 id="development-activity" className="flex items-center gap-2 text-base font-semibold text-white"><Activity className="size-4 text-cyan-300" /> Development activity</h2>
          {activities.length > 0 ? (
            <ul className="mt-3 divide-y divide-white/8">
              {activities.slice(0, 5).map((item) => {
                const project = projects.find((candidate) => candidate.id === item.projectId);
                const destination = item.screen && !Object.hasOwn(screenAliases, item.screen) ? resolveScreenId(item.screen) : null;
                return (
                  <li key={item.id} className="py-2.5">
                    {project && destination ? (
                      <button onClick={() => openWorkspace(project, destination)} className="text-left text-sm text-slate-100 hover:text-violet-300">{item.title}</button>
                    ) : <p className="text-sm text-slate-100">{item.title}</p>}
                    <p className="mt-1 text-xs text-slate-400">{[project?.title, new Date(item.createdAt).toLocaleString()].filter(Boolean).join(' · ')}</p>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-400">Project updates, roadmap changes, and verification activity will appear here.</p>}
        </section>
      </div>
    </div>
  );
}
