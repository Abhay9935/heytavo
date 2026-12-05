import { projectLink } from '../../project/projectJourney';
import { isIntakePlan } from '../discovery/projectIntake';
import { Modal } from '../ui/Modal';
import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useMemo, useState } from 'react';
import { Archive, CalendarDays, CheckCircle2, ExternalLink, FolderKanban, Pencil, Plus, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react';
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
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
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
    <div className="max-w-7xl mx-auto pb-14 space-y-6">
      <header className="rounded-[30px] p-6 sm:p-8 border border-indigo-400/15 bg-[linear-gradient(135deg,rgba(30,27,75,.78),rgba(2,6,23,.97)_55%,rgba(8,47,73,.52))] relative overflow-hidden">
        <div className="absolute -right-12 -top-16 w-72 h-72 rounded-full bg-cyan-500/8 blur-3xl" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl"><h1 className="text-3xl sm:text-4xl font-bold text-white mt-2">Workspaces</h1><p className="text-xs text-slate-400 mt-3 leading-6">Open or manage your saved projects.</p></div>
          <button onClick={() => onNavigate('create_project')} className="min-h-11 px-5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 border border-violet-300/20 text-xs font-semibold text-white flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> New Project</button>
        </div>
      </header>

      {notice && <div role="status" className="rounded-xl border border-cyan-400/15 bg-cyan-500/5 p-3 text-[10px] text-cyan-100">{notice}</div>}

      <section className="flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
        <div className="relative flex-1 max-w-xl"><Search className="w-4 h-4 text-slate-600 absolute left-4 top-1/2 -translate-y-1/2" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects by name, idea, platform or stack…" className="w-full h-11 pl-11 pr-4 rounded-2xl bg-black/20 border border-white/7 text-xs text-white placeholder-slate-600" /></div>
        <div className="flex flex-wrap p-1 rounded-xl bg-black/15 border border-white/5">{(['all','active','completed','archived'] as View[]).map((item)=><button key={item} onClick={()=>setView(item)} className={`px-3 py-2 rounded-lg text-[10px] capitalize ${view===item?'bg-violet-500/15 text-violet-100':'text-slate-500'}`}>{item}</button>)}</div>
      </section>

      <section className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visible.map((project) => {
          const active = project.id === activeProject.id;
          const tasks=project.blueprint.roadmap.flatMap((phase)=>phase.tasks); const done=tasks.filter((task)=>task.completed).length;
          const progress=tasks.length?Math.round((done/tasks.length)*100):0;
          return <article key={project.id} className={`rounded-3xl p-5 border min-h-[330px] flex flex-col ${active?'bg-violet-500/7 border-violet-400/25':'bg-black/15 border-white/5'} ${project.archived?'opacity-75':''}`}>
            <div className="flex items-start justify-between gap-3"><div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500/15 to-cyan-500/5 border border-violet-400/15 grid place-items-center"><FolderKanban className="w-5 h-5 text-violet-200" /></div><span className="text-[9px] uppercase tracking-[.15em] px-2 py-1 rounded-lg border border-white/6 text-slate-500">{project.archived?'Archived':project.status||'active'}</span></div>
            <h2 className="text-lg font-bold text-white mt-4">{project.title}</h2><p className="text-[11px] text-slate-500 leading-5 mt-2 line-clamp-3">{project.appIdea}</p>
            <div className="grid grid-cols-2 gap-2 mt-4 text-[10px]"><div className="rounded-xl bg-black/20 border border-white/5 p-3"><CalendarDays className="w-3.5 h-3.5 text-violet-300"/><div className="text-slate-600 mt-2">Created</div><div className="text-slate-300 mt-0.5">{project.createdAt?new Date(project.createdAt).toLocaleDateString():'Unknown'}</div></div><div className="rounded-xl bg-black/20 border border-white/5 p-3"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-300"/><div className="text-slate-600 mt-2">Roadmap</div><div className="text-slate-300 mt-0.5">{tasks.length?`${done}/${tasks.length} · ${progress}%`:'No tasks yet'}</div></div></div>
            <div className="flex flex-wrap gap-2 mt-4">
              <button disabled={Boolean(busyId)} onClick={()=>startEdit(project)} className="px-2.5 py-2 rounded-lg border border-white/7 text-[9px] text-slate-300 flex items-center gap-1"><Pencil className="w-3 h-3"/>Edit</button>
              {!project.archived && project.status!=='completed' && <button disabled={Boolean(busyId)} onClick={()=>runUpdate({...project,status:'completed'},'Project marked completed.')} className="px-2.5 py-2 rounded-lg border border-emerald-400/12 text-[9px] text-emerald-200">Complete</button>}
              {!project.archived && <button disabled={Boolean(busyId)} onClick={()=>runUpdate({...project,archived:true,archivedAt:new Date().toISOString(),status:'paused'},'Project archived.')} className="px-2.5 py-2 rounded-lg border border-amber-400/12 text-[9px] text-amber-200 flex items-center gap-1"><Archive className="w-3 h-3"/>Archive</button>}
              {project.archived && <button disabled={Boolean(busyId)} onClick={()=>runUpdate({...project,archived:false,archivedAt:null,status:'active'},'Project reopened.')} className="px-2.5 py-2 rounded-lg border border-cyan-400/12 text-[9px] text-cyan-200 flex items-center gap-1"><RotateCcw className="w-3 h-3"/>Reopen</button>}
              <button disabled={Boolean(busyId)} onClick={()=>{if(!busyId){setNotice('');setDeleteCandidate(project);}}} className="px-2.5 py-2 rounded-lg border border-rose-400/12 text-[9px] text-rose-200 flex items-center gap-1"><Trash2 className="w-3 h-3"/>Delete</button>
            </div>
            {isIntakePlan(project.blueprint.geminiData?.discovery?.intake) && <a href={projectLink(project, 'create_project')} className="mt-3 text-xs text-cyan-300 underline">Open project chat</a>}
            <div className="grid grid-cols-2 gap-2 mt-auto pt-5"><button disabled={project.archived||Boolean(busyId)} onClick={()=>openProject(project)} className="px-3 py-2.5 rounded-xl bg-violet-500/12 border border-violet-400/20 text-[10px] font-semibold text-violet-100 flex items-center justify-center gap-1.5 disabled:opacity-40"><ExternalLink className="w-3.5 h-3.5" /> Open</button><button disabled={project.archived||Boolean(busyId)} onClick={()=>askAboutProject(project)} className="px-3 py-2.5 rounded-xl border border-cyan-400/15 text-[10px] text-cyan-200 flex items-center justify-center gap-1.5 disabled:opacity-40"><Sparkles className="w-3.5 h-3.5" /> Ask AI</button></div>
          </article>;
        })}
      </section>

      {visible.length===0 && <section className="glass-panel rounded-3xl p-10 text-center"><FolderKanban className="w-9 h-9 text-slate-700 mx-auto"/><h2 className="text-sm font-bold text-white mt-4">{projects.length?'No projects match this view':'No projects yet'}</h2><p className="text-xs text-slate-600 mt-2">{projects.length?'Change the filter or search.':'Create your first project to start building.'}</p>{!projects.length&&<button onClick={()=>onNavigate('create_project')} className="mt-4 px-4 py-2.5 rounded-xl bg-violet-600 text-xs text-white">Create Project</button>}</section>}

      {editing && <Modal label="Edit project" busy={Boolean(busyId)} onClose={()=>setEditing(null)}><h2 className="text-lg font-bold text-white">Edit project</h2><p className="text-[10px] text-slate-500 mt-1">These fields update the stored project identity without replacing its generated blueprint.</p><label className="block mt-5 text-[10px] text-slate-500">Project name<input value={draftTitle} onChange={(e)=>setDraftTitle(e.target.value)} maxLength={120} className="mt-2 w-full rounded-xl border border-white/8 bg-black/20 p-3 text-xs text-white"/></label><label className="block mt-4 text-[10px] text-slate-500">Project idea<textarea value={draftIdea} onChange={(e)=>setDraftIdea(e.target.value)} maxLength={4000} rows={5} className="mt-2 w-full rounded-xl border border-white/8 bg-black/20 p-3 text-xs text-white"/></label><div className="flex justify-end gap-2 mt-5"><button disabled={Boolean(busyId)} onClick={()=>setEditing(null)} className="px-4 py-2 rounded-xl border border-white/8 text-xs text-slate-400">Cancel</button><button disabled={!draftTitle.trim()||!draftIdea.trim()||busyId===editing.id} onClick={saveEdit} className="px-4 py-2 rounded-xl bg-violet-600 text-xs text-white disabled:opacity-40">Save</button></div></Modal>}

      {deleteCandidate && <Modal label={`Delete ${deleteCandidate.title} permanently?`} busy={Boolean(busyId)} onClose={()=>setDeleteCandidate(null)}><h2 className="text-lg font-bold text-white">Delete {deleteCandidate.title} permanently?</h2><p className="text-xs text-slate-500 mt-3 leading-6">This permanently removes the project, its blueprint, roadmap progress, generated prompts, and project verification state. This cannot be undone.</p>{notice&&<p role="alert" className="mt-3 text-xs text-rose-200">{notice}</p>}<div className="flex justify-end gap-2 mt-5"><button disabled={Boolean(busyId)} onClick={()=>setDeleteCandidate(null)} className="px-4 py-2 rounded-xl border border-white/8 text-xs text-slate-400">Cancel</button><button disabled={busyId===deleteCandidate.id} onClick={confirmDelete} className="px-4 py-2 rounded-xl bg-rose-600 text-xs text-white disabled:opacity-40">{busyId===deleteCandidate.id?'Deleting…':'Delete permanently'}</button></div></Modal>}
    </div>
  );
};
