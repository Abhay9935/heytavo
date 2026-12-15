import GradientText from '../bits/GradientText';
import SpotlightCard from '../bits/SpotlightCard';
import { ProjectHandoff } from '../ProjectHandoff';
import { useEffect, useState, type CSSProperties } from 'react';
import { Activity, ArrowRight, ArrowUpRight, FolderKanban, Layers, Map as MapIcon, MessageSquare, Blocks, Terminal, CircleCheck } from 'lucide-react';
import { isRealProject } from '../../data/emptyProject';
import { useAuth } from '../../firebase/authContext';
import { resolveScreenId, screenAliases } from '../../navigation/screenRegistry';
import type { Project, ScreenId } from '../../types/blueprint';
import { watchActivityPreference } from '../../firebase/developerProfileService';
import { readActivities } from '../../utils/activityStore';
import { deriveNextAction } from '../../utils/projectIntelligence';
import { readRepositoryReport } from '../../utils/repositoryStorage';

const actions = [
  { screen: 'architecture_spec', title: 'Blueprint', caption: 'Review your plan', icon: Layers, color: '#ac84ff' },
  { screen: 'feature_builder', title: 'Feature Builder', caption: 'Scope a change', icon: Blocks, color: '#64b8ff' },
  { screen: 'prompt_generator', title: 'Build prompt', caption: 'Brief your editor', icon: Terminal, color: '#53d9b6' },
  { screen: 'ai_copilot', title: 'Ask HeyTavo', caption: 'Get project advice', icon: MessageSquare, color: '#ffb083' },
] as const;

interface DashboardScreenProps {
  projects: Project[];
  activeProject: Project;
  onSelectProject: (project: Project) => void;
  onNavigate: (screen: ScreenId, projectId?: string) => void;
}

function roadmapProgress(project: Project) {
  const tasks = project.blueprint.roadmap.flatMap((phase) => phase.tasks);
  return { completed: tasks.filter((task) => task.completed).length, total: tasks.length };
}

export function DashboardScreen({ projects, activeProject, onSelectProject, onNavigate }: DashboardScreenProps) {
  const { user } = useAuth();
  const [activityOwner, setActivityOwner] = useState<string>();
  const uid = user?.uid;
  useEffect(() => {
    setActivityOwner(undefined);
    if (!uid) return;
    return watchActivityPreference(uid, enabled => setActivityOwner(enabled ? uid : undefined));
  }, [uid]);
  const showActivity = Boolean(uid && uid === activityOwner);
  const [, setActivityVersion] = useState(0);
  useEffect(() => {
    if (!showActivity) return;
    const refresh = () => setActivityVersion((version) => version + 1);
    window.addEventListener('devmentor-activity-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('devmentor-activity-changed', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [showActivity]);

  const activities = showActivity ? readActivities(uid).filter((item) => item.type !== 'learning' && item.type !== 'practice') : [];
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
    allowActivityAnalytics: showActivity,
    repositoryReport: readRepositoryReport(user?.uid, activeProject.id),
  }) : null;

  const openWorkspace = (project: Project, screen: ScreenId = 'project_overview') => {
    onSelectProject(project);
    onNavigate(screen, project.id);
  };

  return (
    <div className="dashboard-page mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl break-words">Welcome back{user?.displayName && <>, <GradientText colors={['var(--ui-accent)', 'var(--ui-accent-secondary)', 'var(--ui-accent)']}>{user.displayName.trim().split(/\s+/)[0]}</GradientText></>}</h1>
          <p className="mt-1 text-sm text-ui-muted">{activeCount ? `You have ${activeCount} active ${activeCount === 1 ? 'project' : 'projects'}.` : 'Create a workspace to get started.'}</p>
        </div>
        {nextAction && activeProject.blueprintStatus !== 'missing' && <ProjectHandoff key={activeProject.id} project={activeProject} next={nextAction}/>}
      </header>
      <div className="dashboard-summary">
        <section className="dashboard-panel dashboard-current" aria-labelledby="current-workspace">
          <div className="dashboard-panel-title"><FolderKanban size={17} /> Active workspace</div>
          <h2 id="current-workspace" className="mt-4 break-words font-bold">{hasProject ? activeProject.title : 'Start your first workspace'}</h2>
          <p className="mt-2 text-sm text-ui-muted">{hasProject ? activeProject.appIdea || activeProject.blueprint.overview.tagline : 'Turn your idea into requirements, a blueprint and a build roadmap.'}</p>
          <div className="dashboard-actions">
            <button onClick={() => hasProject ? openWorkspace(activeProject) : onNavigate('create_project')} className="app-control app-control-primary">{hasProject ? 'Open workspace' : 'Plan a project'} <ArrowRight size={16} /></button>
          </div>
        </section>
        <section className="dashboard-panel flex flex-col" aria-labelledby="roadmap-progress">
          <div className="flex justify-between items-center">
            <h2 id="roadmap-progress" className="dashboard-panel-title"><MapIcon size={17} /> Roadmap progress</h2>
            {hasProject && <button aria-label="View roadmap" className="p-1 text-ui-muted hover:text-ui-ink" onClick={() => onNavigate('roadmap')}><ArrowUpRight size={18} /></button>}
          </div>
          <div className="dashboard-progress">
            <div className="dashboard-meter" style={{ '--progress-angle': `${completion * 3.6}deg` } as CSSProperties}><strong>{completion}%</strong></div>
            <div>
              <strong className="text-xl font-bold">{progress?.total ? `${progress.completed} / ${progress.total}` : 'No tasks yet'}</strong>
              <p className="mt-1 text-sm text-ui-muted">{progress?.total ? 'Tasks completed' : 'Your plan will appear here.'}</p>
            </div>
          </div>
          {nextAction && <button onClick={() => onNavigate(nextAction.screen)} className="dashboard-next">
            <CircleCheck className="shrink-0" size={16}/><span>Next · {nextAction.title}</span><ArrowRight size={16} className="shrink-0 ml-auto"/>
          </button>}
        </section>
      </div>
      {hasProject && <div className="dashboard-tools">
        {actions.map(({ screen, title, caption, icon: Icon, color }) =>
          <SpotlightCard key={screen} spotlightColor={color} className="dashboard-tool" style={{ '--tool': color } as CSSProperties}>
            <button onClick={() => onNavigate(screen)}>
              <span className="tool-icon"><Icon size={20}/></span>
              <ArrowUpRight size={17} className="text-ui-muted"/>
              <strong>{title}</strong>
              <span className="text-ui-muted text-xs">{caption}</span>
            </button>
          </SpotlightCard>
        )}
      </div>}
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
                      <FolderKanban className="size-8 p-2 rounded-lg bg-ui-accent-tint shrink-0 text-ui-accent" />
                      <span className="min-w-0 flex-1 truncate text-sm text-ui-ink">{project.title}</span>
                      <progress className="hidden sm:block w-20 h-1.5 accent-ui-solid" aria-label="Task progress" max={total || 1} value={completed} /><span className="shrink-0 text-xs text-ui-muted">{completed}/{total} tasks</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-ui-muted">No recent workspaces.</p>}
        </section>

        {showActivity && <section className="dashboard-panel" aria-labelledby="development-activity">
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
        </section>}
      </div>
    </div>
  );
}
