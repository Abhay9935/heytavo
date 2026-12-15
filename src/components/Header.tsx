import { useModalFocus } from '../hooks/useModalFocus';
import { Avatar } from './ui/Avatar';
import { storage } from '../utils/browserStorage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing, BookOpen, ChevronRight, Command, Download, FolderKanban, Layers,
  LogIn, LogOut, Menu, PanelLeft, Plus, Search, ShieldCheck,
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
  sidebarHidden: boolean;
  onToggleDesktop: () => void;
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
const accountItems: SearchItem[] = (['profile', 'settings', 'models', 'notifications', 'whats_new'] as const).map((screen) => ({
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
  sidebarHidden, onToggleDesktop,
  isSidebarOpen,
  onToggleSidebarMobile,
}) => {
  const { user, signOut } = useAuth();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const panel = React.useRef<HTMLDivElement>(null);
  useModalFocus(panel, isCommandOpen, () => setIsCommandOpen(false));
  const [query, setQuery] = useState('');
  const [designSearchItems, setDesignSearchItems] = useState<SearchItem[]>([]);
  const repositoryReport = useMemo(
    () => readRepositoryReport(user?.uid, activeProject.id),
    [user?.uid, activeProject.id, currentScreen, isCommandOpen],
  );
  const isProjectView = !['landing', 'login', 'create_project'].includes(currentScreen);
  const guestHeader = !user && !isProjectView;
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
        const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
        if (dialog && dialog !== panel.current) return;
        event.preventDefault();
        setIsCommandOpen((value) => !value);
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
      <header className="spatial-header sticky top-0 z-40 w-full px-2 md:px-5 flex items-center justify-between gap-2 sm:gap-3">
        <div className="brand-dock flex items-center gap-1.5 sm:gap-3 shrink-0">
          {isProjectView && (
            <button onClick={onToggleSidebarMobile} className="app-control lg:hidden" aria-label="Toggle navigation sidebar" aria-expanded={isSidebarOpen} aria-controls="workspace-navigation">
              <Menu className="w-5 h-5" />
            </button>
          )}
          <button onClick={() => onNavigate('landing')} className="flex items-center gap-2 text-left group" aria-label="HeyTavo home">
            <DevMentorLogo variant="icon" size="sm" decorative />
            <span className={`font-bold text-lg tracking-tight text-ui-ink ${guestHeader ? '' : 'hidden sm:block'}`}>HeyTavo</span>
          </button>
          {isProjectView && (
            <button className="rail-fold hidden lg:grid" onClick={onToggleDesktop} aria-label={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'} aria-expanded={!sidebarHidden} aria-controls="workspace-navigation" title={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}>
              <PanelLeft size={18} />
            </button>
          )}
        </div>

        {isProjectView && (
          <div className="header-context hidden min-w-0 items-center gap-2 whitespace-nowrap text-xs text-ui-muted md:flex">
            {allProjects.length > 0 && (
              <>
                <select
                  aria-label="Active project"
                  value={activeProject.id}
                  onChange={(event) => {
                    const selected = allProjects.find((project) => project.id === event.target.value);
                    if (selected) onSelectProject(selected);
                  }}
                  className="min-w-0 max-w-52 truncate rounded-lg border border-ui-line bg-ui-panel px-2 py-1 text-ui-body"
                >
                  {allProjects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
                </select>
                <ChevronRight className="size-3.5 shrink-0 text-ui-muted" aria-hidden="true" />
              </>
            )}
            <span className="truncate">{screenTitleMap[currentScreen]}</span>
          </div>
        )}

        <div className="app-bar-actions">
          <button onClick={() => setIsCommandOpen(true)} className="app-control open-command" title="Search (⌘K)" aria-label="Search HeyTavo">
            <Search className="w-3.5 h-3.5" /><span className="hidden lg:inline">Search</span><span className="hidden lg:inline font-mono text-[11px] border border-ui-line rounded px-1">⌘K</span>
          </button>

          {user && <NotificationBell onNavigate={onNavigate} />}

          {isProjectView && allProjects.length > 0 && (
            <button onClick={onOpenExport} className="app-control header-export" title="Export Blueprint" aria-label="Export Blueprint">
              <Download className="w-3.5 h-3.5" /><span className="sr-only">Export</span>
            </button>
          )}

          {(currentScreen !== 'create_project' || user) && (
            <button onClick={() => onNavigate('create_project')} aria-label="New Project" className="app-control app-control-primary">
              <Plus className="w-3.5 h-3.5" /><span className={guestHeader ? '' : 'hidden lg:inline'}>New Project</span>
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-ui-line">
              <button type="button" onClick={() => onNavigate('profile')} aria-label="Account profile"><Avatar src={user.photoURL} label={user.displayName || user.email || 'User'} className="w-7 h-7 rounded-lg border border-ui-accent/25 object-cover shadow-[0_0_14px_rgba(139,92,246,.12)] text-xs" /></button>
              <button onClick={signOut} className="p-1.5 text-ui-muted hover:text-ui-danger rounded-lg" title="Sign Out" aria-label="Sign Out"><LogOut className="w-3.5 h-3.5" /></button>
            </div>
          ) : currentScreen !== 'login' && (
            <button onClick={() => onNavigate('login')} aria-label="Sign In" className="app-control"><LogIn className="w-3.5 h-3.5 text-ui-accent" /><span className={guestHeader ? '' : 'hidden sm:inline'}>Sign In</span></button>
          )}
        </div>
      </header>

      {isCommandOpen && (
        <div className="command-overlay" onMouseDown={(e) => { if (e.currentTarget === e.target) setIsCommandOpen(false); }}>
          <div ref={panel} className="command-panel" role="dialog" aria-modal="true" aria-label="Search HeyTavo" onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('input,button'));
              const index = items.indexOf(document.activeElement as HTMLElement);
              items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
              return;
            }
            if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
              if (filteredItems.length) go(filteredItems[0]);
              else event.currentTarget.querySelector('button')?.click();
              return;
            }
          }}>
            <div className="p-3 border-b border-ui-line flex items-center gap-3">
              <Search className="w-4 h-4 text-ui-accent-secondary" />
              <input aria-label="Search HeyTavo" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search workspaces, tools, and repository findings…" className="flex-1 bg-transparent! border-0! shadow-none! outline-none! text-sm text-ui-ink placeholder-ui-muted" />
              <span className="text-[11px] text-ui-muted font-mono border border-ui-line rounded px-1.5 py-0.5">ESC</span>
            </div>
            <div className="p-2 max-h-[380px] overflow-y-auto">
              {query.trim() && <button onClick={() => { const text=query.trim(); storage.setItem(`devmentor_copilot_prefill:${user?.uid || 'anonymous'}`, `Treat this as a natural-language HeyTavo command for the current project and page. Help me safely accomplish it without claiming unverified work:\n\n${text}\n\nCurrent page: ${screenTitleMap[currentScreen]}. Project: ${activeProject.title}.`); setIsCommandOpen(false); setQuery(''); onNavigate('ai_copilot'); }} className="w-full flex items-center gap-3 p-3 mb-2 rounded-xl text-left bg-ui-accent-tint border border-ui-accent/25 hover:border-ui-accent/25"><div className="w-8 h-8 rounded-lg bg-ui-accent-tint border border-ui-accent/25 grid place-items-center"><DevMentorLogoIcon className="w-5 h-5"/></div><div className="flex-1 min-w-0"><div className="text-xs font-semibold text-ui-accent">Ask HeyTavo</div><div className="text-[11px] text-ui-muted mt-0.5 truncate">{query.trim()}</div></div><ChevronRight className="w-3.5 h-3.5 text-ui-accent"/></button>}
              {filteredItems.map((item) => {
                const Icon = item.icon;
                return <button key={item.id} onClick={() => go(item)} className="w-full flex items-center gap-3 p-3 rounded-xl text-left hover:bg-ui-accent-tint border border-transparent hover:border-ui-accent/25 group"><div className="w-8 h-8 rounded-lg bg-ui-accent-tint border border-ui-accent/25 grid place-items-center"><Icon className="w-4 h-4 text-ui-muted group-hover:text-ui-accent-secondary" /></div><div className="flex-1"><div className="text-xs font-semibold text-ui-body">{item.label}</div><div className="text-[11px] uppercase tracking-wider text-ui-muted mt-0.5">{item.group}</div></div><ChevronRight className="w-3.5 h-3.5 text-ui-muted" /></button>;
              })}
              {filteredItems.length === 0 && <div className="p-8 text-center text-xs text-ui-muted">No matching module found.</div>}
            </div>
            <div className="px-4 py-2.5 border-t border-ui-line text-[11px] text-ui-muted flex items-center gap-2"><Command className="w-3 h-3" /> ↑ ↓ to navigate · Enter to open · Esc to close</div>
          </div>
        </div>
      )}
    </>
  );
};
