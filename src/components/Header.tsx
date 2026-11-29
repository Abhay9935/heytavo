import { Avatar } from './ui/Avatar';
import { storage } from '../utils/browserStorage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing, BookOpen, ChevronRight, Command, Download, FolderKanban, Layers,
  LogIn, LogOut, Menu, Plus, Search, ShieldCheck,
} from 'lucide-react';
import type { Project, ScreenId } from '../types/blueprint';
import { workspaceModules } from '../navigation/workspaceNavigation';
import { useAuth } from '../firebase/authContext';
import { readRepositoryReport } from '../utils/repositoryStorage';
import { DevMentorLogo, DevMentorLogoIcon } from './brand/DevMentorLogo';
import { NotificationBell } from './notifications/NotificationBell';

interface HeaderProps {
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  activeProject: Project;
  allProjects: Project[];
  onSelectProject: (proj: Project) => void;
  onOpenExport: () => void;
  isSidebarOpen: boolean;
  onToggleSidebarMobile: () => void;
}

import { screenLabels as screenTitleMap } from '../navigation/screenRegistry';

interface SearchItem {
  id: string;
  screen: ScreenId;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  project?: Project;
  designTarget?: string;
}

const commandItems: SearchItem[] = workspaceModules.flatMap(({ id, screens }) =>
  [id, ...screens].map((screen) => ({
    id: `screen:${screen}`,
    screen,
    label: screenTitleMap[screen],
    group: screenTitleMap[id],
    icon: Layers,
  })),
);
const accountItems: SearchItem[] = (['profile', 'settings', 'notifications', 'whats_new'] as const).map((screen) => ({
  id: `screen:${screen}`,
  screen,
  label: screenTitleMap[screen],
  group: 'Account',
  icon: BellRing,
}));

export const Header: React.FC<HeaderProps> = ({
  currentScreen,
  onNavigate,
  activeProject,
  allProjects,
  onSelectProject,
  onOpenExport,
  isSidebarOpen,
  onToggleSidebarMobile,
}) => {
  const { user, signOut } = useAuth();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [designSearchItems, setDesignSearchItems] = useState<SearchItem[]>([]);
  const repositoryReport = useMemo(
    () => readRepositoryReport(user?.uid, activeProject.id),
    [user?.uid, activeProject.id, currentScreen, isCommandOpen],
  );
  const isProjectView = !['landing', 'login', 'create_project'].includes(currentScreen);
  const projectItems: SearchItem[] = allProjects.map((project) => ({
    id: `project:${project.id}`,
    screen: 'project_overview',
    label: project.title,
    group: 'Workspace',
    icon: FolderKanban,
    project,
  }));
  const findingItems: SearchItem[] = (repositoryReport?.findings ?? []).map((finding, index) => ({
    id: `finding:${finding.id || index}`,
    screen: 'repository_health',
    label: finding.title || 'Repository finding',
    group: `Repository finding · ${finding.severity || 'Issue'}`,
    icon: ShieldCheck,
  }));
  const allSearchItems = [...commandItems, ...accountItems, ...projectItems, ...designSearchItems, ...findingItems];
  const filteredItems = allSearchItems.filter((item) => query.toLowerCase().split(/\s+/).filter(Boolean).every(word=>`${item.label} ${item.group}`.toLowerCase().includes(word)||(word.endsWith('s')&&word.length>4&&`${item.label} ${item.group}`.toLowerCase().includes(word.slice(0,-1))))).slice(0, 60);

  useEffect(() => {
    if (!isCommandOpen) return;
    let active = true;
    Promise.all([import('../data/designs/catalog'), import('../data/designs/learning')])
      .then(([designs, learning]) => {
        if (!active) return;
        setDesignSearchItems([
          ...designs.designConcepts.map((design): SearchItem => ({
            id: `design:${design.id}`, screen: 'uiux_planner', label: design.title,
            group: `Design · ${design.dimension} · ${design.tags.join(' ')}`, icon: Layers,
            designTarget: `design:${design.id}`,
          })),
          ...learning.designLessons.map((lesson): SearchItem => ({
            id: `lesson:${lesson.id}`, screen: 'uiux_planner', label: lesson.title,
            group: 'UI/UX guidance', icon: BookOpen, designTarget: `lesson:${lesson.id}`,
          })),
        ]);
      })
      .catch(() => { if (active) setDesignSearchItems([]); });
    return () => { active = false; };
  }, [isCommandOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsCommandOpen((value) => !value);
      }
      if (event.key === 'Escape') {
        setIsCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const go = (item: SearchItem) => {
    if (item.project) onSelectProject(item.project);
    if (item.designTarget) storage.setItem('devmentor_design_target', item.designTarget);
    window.dispatchEvent(new CustomEvent('devmentor-content-target', { detail: { screen: item.screen } }));
    setIsCommandOpen(false);
    setQuery('');
    onNavigate(item.screen);
  };

  return (
    <>
      <header className="spatial-header sticky top-0 z-40 w-full h-14 px-3 md:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          {isProjectView && (
            <button onClick={onToggleSidebarMobile} className="lg:hidden p-2.5 text-slate-400 hover:text-white rounded-lg border border-transparent hover:border-violet-400/20" aria-label="Toggle navigation sidebar" aria-expanded={isSidebarOpen} aria-controls="workspace-navigation">
              <Menu className="w-5 h-5" />
            </button>
          )}
          <button onClick={() => onNavigate('landing')} className="flex items-center gap-2.5 text-left group" aria-label="DevMentor AI home">
            <DevMentorLogo variant="icon" size="sm" decorative />
            <div className="hidden sm:block leading-tight">
              <div className="font-bold text-sm tracking-tight text-white">DevMentor AI</div>
              <div className="text-[8px] font-mono uppercase tracking-[.2em] text-slate-600">Developer OS</div>
            </div>
          </button>
        </div>

        {isProjectView && (
          <div className="hidden min-w-0 items-center gap-2 whitespace-nowrap text-xs text-slate-400 md:flex">
            {allProjects.length > 0 && (
              <>
                <select
                  aria-label="Active project"
                  value={activeProject.id}
                  onChange={(event) => {
                    const selected = allProjects.find((project) => project.id === event.target.value);
                    if (selected) onSelectProject(selected);
                  }}
                  className="min-w-0 max-w-52 truncate rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-slate-200"
                >
                  {allProjects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
                </select>
                <ChevronRight className="size-3.5 shrink-0 text-slate-600" aria-hidden="true" />
              </>
            )}
            <span className="truncate">{screenTitleMap[currentScreen]}</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => setIsCommandOpen(true)} className="flex items-center gap-2 h-8 px-2.5 rounded-lg text-[10px] text-slate-500 bg-black/10 border border-white/5 hover:border-violet-400/20 hover:text-slate-300" title="Search (⌘K)" aria-label="Search DevMentor">
            <Search className="w-3.5 h-3.5" /><span className="hidden lg:inline">Search</span><span className="hidden lg:inline font-mono text-[9px] border border-white/8 rounded px-1">⌘K</span>
          </button>

          {user && <NotificationBell onNavigate={onNavigate} />}

          {isProjectView && allProjects.length > 0 && (
            <button onClick={onOpenExport} className="h-8 flex items-center gap-1.5 px-2.5 text-xs font-medium text-slate-300 bg-black/10 border border-white/5 rounded-lg hover:border-violet-400/20 hover:text-white" title="Export Blueprint" aria-label="Export Blueprint">
              <Download className="w-3.5 h-3.5" /><span className="hidden lg:inline">Export</span>
            </button>
          )}

          <button onClick={() => onNavigate('create_project')} aria-label="New Project" className="h-8 flex items-center gap-1.5 px-2.5 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 rounded-lg border border-violet-400/20 shadow-[0_8px_24px_rgba(124,58,237,.18)]">
            <Plus className="w-3.5 h-3.5" /><span className="hidden lg:inline">New Project</span>
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-white/5">
              <button type="button" onClick={() => onNavigate('profile')} aria-label="Account profile"><Avatar src={user.photoURL} label={user.displayName || user.email || 'User'} className="w-7 h-7 rounded-lg border border-violet-400/30 object-cover shadow-[0_0_14px_rgba(139,92,246,.12)] text-xs" /></button>
              <button onClick={signOut} className="p-1.5 text-slate-600 hover:text-rose-300 rounded-lg" title="Sign Out" aria-label="Sign Out"><LogOut className="w-3.5 h-3.5" /></button>
            </div>
          ) : currentScreen !== 'login' && (
            <button onClick={() => onNavigate('login')} aria-label="Sign In" className="h-8 flex items-center gap-1.5 px-2.5 text-xs font-medium text-slate-200 bg-black/10 border border-white/5 hover:border-violet-400/20 rounded-lg"><LogIn className="w-3.5 h-3.5 text-violet-300" /><span className="hidden sm:inline">Sign In</span></button>
          )}
        </div>
      </header>

      {isCommandOpen && (
        <div className="command-overlay" onMouseDown={(e) => { if (e.currentTarget === e.target) setIsCommandOpen(false); }}>
          <div className="command-panel" role="dialog" aria-modal="true" aria-label="Search DevMentor" onKeyDown={(event) => {
            if (event.key !== 'Tab') return;
            const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('input, button:not([disabled])'));
            const first = controls[0], last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
          }}>
            <div className="p-3 border-b border-white/5 flex items-center gap-3">
              <Search className="w-4 h-4 text-cyan-300" />
              <input aria-label="Search DevMentor" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search workspaces, tools, and repository findings…" className="flex-1 bg-transparent! border-0! shadow-none! outline-none! text-sm text-white placeholder-slate-600" />
              <span className="text-[9px] text-slate-600 font-mono border border-white/5 rounded px-1.5 py-0.5">ESC</span>
            </div>
            <div className="p-2 max-h-[380px] overflow-y-auto">
              {query.trim() && <button onClick={() => { const text=query.trim(); storage.setItem(`devmentor_copilot_prefill:${user?.uid || 'anonymous'}`, `Treat this as a natural-language DevMentor command for the current project and page. Help me safely accomplish it without claiming unverified work:\n\n${text}\n\nCurrent page: ${screenTitleMap[currentScreen]}. Project: ${activeProject.title}.`); setIsCommandOpen(false); setQuery(''); onNavigate('ai_copilot'); }} className="w-full flex items-center gap-3 p-3 mb-2 rounded-xl text-left bg-fuchsia-500/7 border border-fuchsia-400/15 hover:border-fuchsia-400/30"><div className="w-8 h-8 rounded-lg bg-fuchsia-500/10 border border-fuchsia-400/15 grid place-items-center"><DevMentorLogoIcon className="w-5 h-5"/></div><div className="flex-1 min-w-0"><div className="text-xs font-semibold text-fuchsia-100">Ask Mentor AI</div><div className="text-[9px] text-slate-500 mt-0.5 truncate">{query.trim()}</div></div><ChevronRight className="w-3.5 h-3.5 text-fuchsia-300"/></button>}
              {filteredItems.map((item) => {
                const Icon = item.icon;
                return <button key={item.id} onClick={() => go(item)} className="w-full flex items-center gap-3 p-3 rounded-xl text-left hover:bg-violet-500/8 border border-transparent hover:border-violet-400/10 group"><div className="w-8 h-8 rounded-lg bg-violet-500/8 border border-violet-400/12 grid place-items-center"><Icon className="w-4 h-4 text-slate-400 group-hover:text-cyan-200" /></div><div className="flex-1"><div className="text-xs font-semibold text-slate-200">{item.label}</div><div className="text-[9px] uppercase tracking-wider text-slate-600 mt-0.5">{item.group}</div></div><ChevronRight className="w-3.5 h-3.5 text-slate-700" /></button>;
              })}
              {filteredItems.length === 0 && <div className="p-8 text-center text-xs text-slate-600">No matching module found.</div>}
            </div>
            <div className="px-4 py-2.5 border-t border-white/5 text-[9px] text-slate-600 flex items-center gap-2"><Command className="w-3 h-3" /> Command palette searches the connected DevMentor workspace</div>
          </div>
        </div>
      )}
    </>
  );
};
