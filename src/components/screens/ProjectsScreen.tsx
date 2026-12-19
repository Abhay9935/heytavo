import { newDiscovery } from '../discovery/discoveryEngine';
import { parkDiscovery, saveDiscovery } from '../discovery/discoveryStorage';
import { useAuth } from '../../firebase/authContext';
import { projectLink } from '../../project/projectJourney';
import { isIntakePlan } from '../discovery/projectIntake';
import { Modal } from '../ui/Modal';
import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useMemo, useState } from 'react';
import { Archive, LayoutGrid, List, CalendarDays, CheckCircle2, ExternalLink, FolderKanban, Pencil, Plus, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react';
import '../../styles/workspaces.css';
import type { Project, ScreenId } from '../../types/blueprint';

interface ProjectsScreenProps {
  projects: Project[];
  activeProject: Project;
  onSelectProject: (project: Project) => void;
  onUpdateProject: (project: Project) => void | Promise<void>;
  onDeleteProject: (project: Project) => void | Promise<void>;
  onNavigate: (screen: ScreenId) => void;
}

type View = 'all' | 'active' | 'completed' | 'archived';

export const ProjectsScreen: React.FC<ProjectsScreenProps> = ({ projects, activeProject, onSelectProject, onUpdateProject, onDeleteProject, onNavigate }) => {
  const { user } = useAuth();
  function copyPlan(project:Project) {
    if (!user || !parkDiscovery(user.uid)) return setNotice('Could not preserve the current draft. Check browser storage.');
    const source = project.blueprint.geminiData?.discovery;
    const draft = newDiscovery();
    draft.details = {...draft.details,...source?.details,title:('Copy of '+project.title).slice(0,120)};
    draft.answers = {...source?.answers,idea:project.appIdea};
    if (isIntakePlan(source?.intake)) draft.intake = {...source.intake, stage:'review',reviewed:false,question:null};
    if (!saveDiscovery(draft,user.uid)) return setNotice('Draft storage unavailable. The original project is unchanged.');
    location.assign('?screen=create_project');
  }
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
  const [layout, setLayout] = useState(() => storage.getItem('heytavo_workspace_layout') === 'grid' ? 'grid' : 'list');
  const [editing, setEditing] = useState<Project | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftIdea, setDraftIdea] = useState('');
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [deleteCandidate, setDeleteCandidate] = useState<Project | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (view === 'active' && (project.archived || project.status === 'completed')) return false;
      if (view === 'completed' && project.status !== 'completed') return false;
      if (view === 'archived' && !project.archived) return false;
      if (!q) return true;
      return `${project.title} ${project.appIdea} ${project.targetPlatform} ${project.techStackPreference}`.toLowerCase().includes(q);
    });
  }, [projects, query, view]);

  const runUpdate = async (project: Project, message: string) => {
    setBusyId(project.id); setNotice('');
    try { await onUpdateProject(project); setNotice(message); return true; }
    catch (error:any) { setNotice(userFacingError(error, 'Project update could not be saved. Please retry.')); return false; }
    finally { setBusyId(''); }
  };

  const openProject = (project: Project) => {
    onSelectProject(project);
    onNavigate('project_overview');
  };

  const askAboutProject = (project: Project) => {
    onSelectProject(project);
    storage.setItem(`devmentor_copilot_prefill:${project.ownerId || 'anonymous'}:${project.id}`, `Help me continue building ${project.title}. First understand the saved project and ask what I want to work on.`);
    onNavigate('ai_copilot');
  };

  const startEdit = (project: Project) => { setEditing(project); setDraftTitle(project.title); setDraftIdea(project.appIdea); setNotice(''); };
  const saveEdit = async () => {
    if (!editing || !draftTitle.trim() || !draftIdea.trim()) return;
    const saved = await runUpdate({ ...editing, title:draftTitle.trim(), appIdea:draftIdea.trim() }, 'Project details saved to Firebase.');
    if (saved) setEditing(null);
  };

  const confirmDelete = async () => {
    if (!deleteCandidate || busyId) return;
    const deleting = deleteCandidate;
    setBusyId(deleting.id); setNotice('');
    try { await onDeleteProject(deleting); setNotice('Project permanently deleted.'); setDeleteCandidate((current) => current?.id === deleting.id ? null : current); }
    catch (error:any) { setNotice(userFacingError(error, 'Project could not be deleted. Please retry the deletion.')); }
    finally { setBusyId((current) => current === deleting.id ? '' : current); }
  };

  return (
    <div className="workspace-library max-w-7xl mx-auto pb-14 space-y-6">
      <header className="pt-1">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl"><h1 className="text-3xl sm:text-4xl font-bold text-ui-ink mt-2">Workspaces</h1><p className="text-xs text-ui-muted mt-3 leading-6">{projects.length} saved {projects.length === 1 ? 'project' : 'projects'} · {projects.filter(p => !p.archived && p.status !== 'completed').length} active</p></div>
          <button onClick={() => onNavigate('create_project')} className="app-control app-control-primary"><Plus className="w-4 h-4" /> New Project</button>
        </div>
      </header>

      {notice && <div role="status" className="rounded-xl border border-ui-accent/25 bg-ui-accent-tint p-3 text-[10px] text-ui-accent-secondary">{notice}</div>}

      <section className="workspace-toolbar">
        <div className="relative flex-1"><Search className="w-4 h-4 text-ui-muted absolute left-4 top-1/2 -translate-y-1/2" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects…" className="w-full h-11 pl-11 pr-4 rounded-lg bg-ui-panel border border-ui-line-strong text-sm text-ui-ink placeholder-ui-muted" aria-label="Search projects" /></div>
        <div className="workspace-controls workspace-filter" role="group" aria-label="Workspace filter">{(['all','active','completed','archived'] as View[]).map((item)=><button key={item} onClick={()=>setView(item)} aria-pressed={view === item} className={`min-h-10 px-3 py-2 rounded-md text-sm capitalize ${view===item?'bg-ui-accent-tint text-ui-accent':'text-ui-muted'}`}>{item}</button>)}</div>
        <div className="workspace-controls workspace-layout" role="group" aria-label="Workspace view">
          {([['grid', 'Grid view', LayoutGrid], ['list', 'List view', List]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" aria-label={label} title={label} aria-pressed={layout === id}
              onClick={() => { setLayout(id); storage.setItem('heytavo_workspace_layout', id); }}>
              <Icon size={17} aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Saved workspaces" className="workspace-list" data-layout={layout}>
        {visible.map((project) => {
          const active = project.id === activeProject.id;
          const tasks=project.blueprint.roadmap.flatMap((phase)=>phase.tasks); const done=tasks.filter((task)=>task.completed).length;
          const progress=tasks.length?Math.round((done/tasks.length)*100):0;
          return (
            <article key={project.id} className="workspace-entry" data-active={active}>
              <div className="workspace-entry-project">
                {active && <span className="workspace-current">Current</span>}
                <span className="workspace-entry-icon"><FolderKanban size={19} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-ui-ink">{project.title}</h2>
                  <p className="workspace-entry-idea">{project.appIdea}</p>
                  {isIntakePlan(project.blueprint.geminiData?.discovery?.intake) && (
                    <a href={projectLink(project, 'create_project')} className="inline-flex min-h-9 items-center text-sm text-ui-accent">Open project chat</a>
                  )}
                </div>
              </div>
              <dl className="workspace-entry-facts">
                <div>
                  <dt><CalendarDays size={14} aria-hidden="true" />{project.updatedAt ? 'Updated' : 'Created'}</dt>
                  <dd>{(project.updatedAt || project.createdAt) ? new Date(project.updatedAt || project.createdAt).toLocaleDateString() : 'Unknown'}</dd>
                </div>
                <div>
                  <dt><CheckCircle2 size={14} aria-hidden="true" />Roadmap</dt>
                  <dd>
                    {tasks.length ? `${done}/${tasks.length} · ${progress}%` : 'No tasks yet'}
                    {tasks.length > 0 && <div className="workspace-meter" aria-hidden="true"><div style={{ width: `${progress}%` }} /></div>}
                  </dd>
                </div>
              </dl>
              <div className="workspace-entry-actions">
                <div className="workspace-entry-open">
                  <span className="workspace-status">{project.archived ? 'Archived' : project.status || 'Active'}</span>
                  <button disabled={project.archived || Boolean(busyId)} onClick={() => openProject(project)} className="app-control app-control-primary"><ExternalLink size={14} aria-hidden="true" />Open</button>
                  <button disabled={project.archived || Boolean(busyId)} onClick={() => askAboutProject(project)} className="app-control"><Sparkles size={14} aria-hidden="true" />Ask AI</button>
                </div>
                <div className="workspace-entry-manage">
                  <button disabled={Boolean(busyId)} onClick={() => copyPlan(project)}>Duplicate as draft</button>
                  <button disabled={Boolean(busyId)} onClick={() => startEdit(project)}><Pencil size={14} aria-hidden="true" />Edit</button>
                  {!project.archived && project.status !== 'completed' && <button disabled={Boolean(busyId)} onClick={() => runUpdate({...project, status:'completed'}, 'Project marked completed.')}>Complete</button>}
                  {!project.archived && <button disabled={Boolean(busyId)} onClick={() => runUpdate({...project, archived:true, archivedAt:new Date().toISOString(), status:'paused'}, 'Project archived.')}><Archive size={14} aria-hidden="true" />Archive</button>}
                  {project.archived && <button disabled={Boolean(busyId)} onClick={() => runUpdate({...project, archived:false, archivedAt:null, status:'active'}, 'Project reopened.')}><RotateCcw size={14} aria-hidden="true" />Reopen</button>}
                  <button disabled={Boolean(busyId)} className="workspace-remove" onClick={() => { setNotice(''); setDeleteCandidate(project); }}><Trash2 size={14} aria-hidden="true" />Delete</button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {visible.length===0 && <section className="glass-panel rounded-3xl p-10 text-center"><FolderKanban className="w-9 h-9 text-ui-muted mx-auto"/><h2 className="text-sm font-bold text-ui-ink mt-4">{projects.length?'No projects match this view':'No projects yet'}</h2><p className="text-xs text-ui-muted mt-2">{projects.length?'Change the filter or search.':'Create your first project to start building.'}</p>{projects.length > 0 && <button className="app-control mt-4" onClick={() => { setView('all'); setQuery(''); }}>Reset filters</button>}{!projects.length&&<button onClick={()=>onNavigate('create_project')} className="mt-4 px-4 py-2.5 rounded-xl bg-ui-solid text-xs text-ui-on-solid">Create Project</button>}</section>}

      {editing && <Modal label="Edit project" busy={Boolean(busyId)} onClose={()=>setEditing(null)}><h2 className="text-lg font-bold text-ui-ink">Edit project</h2><p className="text-[10px] text-ui-muted mt-1">These fields update the stored project identity without replacing its generated blueprint.</p><label className="block mt-5 text-[10px] text-ui-muted">Project name<input value={draftTitle} onChange={(e)=>setDraftTitle(e.target.value)} maxLength={120} className="mt-2 w-full rounded-xl border border-ui-line bg-ui-inset p-3 text-xs text-ui-ink"/></label><label className="block mt-4 text-[10px] text-ui-muted">Project idea<textarea value={draftIdea} onChange={(e)=>setDraftIdea(e.target.value)} maxLength={4000} rows={5} className="mt-2 w-full rounded-xl border border-ui-line bg-ui-inset p-3 text-xs text-ui-ink"/></label><div className="flex justify-end gap-2 mt-5"><button disabled={Boolean(busyId)} onClick={()=>setEditing(null)} className="px-4 py-2 rounded-xl border border-ui-line text-xs text-ui-muted">Cancel</button><button disabled={!draftTitle.trim()||!draftIdea.trim()||busyId===editing.id} onClick={saveEdit} className="px-4 py-2 rounded-xl bg-ui-solid text-xs text-ui-on-solid disabled:opacity-40">Save</button></div></Modal>}

      {deleteCandidate && <Modal label={`Delete ${deleteCandidate.title} permanently?`} busy={Boolean(busyId)} onClose={()=>setDeleteCandidate(null)}><h2 className="text-lg font-bold text-ui-ink">Delete {deleteCandidate.title} permanently?</h2><p className="text-xs text-ui-muted mt-3 leading-6">This permanently removes the project, its blueprint, roadmap progress, generated prompts, and project verification state. This cannot be undone.</p>{notice&&<p role="alert" className="mt-3 text-xs text-ui-danger">{notice}</p>}<div className="flex justify-end gap-2 mt-5"><button disabled={Boolean(busyId)} onClick={()=>setDeleteCandidate(null)} className="px-4 py-2 rounded-xl border border-ui-line text-xs text-ui-muted">Cancel</button><button disabled={busyId===deleteCandidate.id} onClick={confirmDelete} className="px-4 py-2 rounded-xl bg-rose-600 text-xs text-ui-on-solid disabled:opacity-40">{busyId===deleteCandidate.id?'Deleting…':'Delete permanently'}</button></div></Modal>}
    </div>
  );
};
