import { Avatar } from './ui/Avatar';
import { storage } from '../utils/browserStorage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  FileCode,
  Plus,
  Download,
  Menu,
  ChevronRight,
  LogIn,
  LogOut,
  Search,
  Command,
  BellRing,
  Sparkles,
  ShieldCheck,
  MapPin,
  LayoutDashboard,
  BookOpen,
  Code2,
  FolderKanban,
  Orbit,
  Trophy,
  BarChart3,
  Settings as SettingsIcon,
  UserRound,
  Stethoscope,
  CircleAlert,
  WandSparkles,
} from 'lucide-react';
import { Project, ScreenId } from '../types/blueprint';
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
  onToggleSidebarMobile: () => void;
}

import { screenLabels as screenTitleMap } from '../navigation/screenRegistry';

export const Header: React.FC<HeaderProps> = ({
  currentScreen,
  onNavigate,
  activeProject,
  allProjects,
  onSelectProject,
  onOpenExport,
  onToggleSidebarMobile,
}) => {
  const { user, signOut } = useAuth();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [dynamicSearchItems, setDynamicSearchItems] = useState<Array<{ id:string; screen:ScreenId; label:string; group:string; icon:React.ComponentType<{ className?: string }>; kind?:'course'|'lesson'|'problem'|'finding'|'design'|'designLesson'|'resource'; target?:string }>>([]);
  const repositoryReport = useMemo(() => readRepositoryReport(user?.uid, activeProject.id), [user?.uid, activeProject.id, currentScreen, isCommandOpen]);

  const isProjectView = !['landing', 'login', 'create_project'].includes(currentScreen);

  const commandItems = useMemo(() => [
    { id: 'dashboard' as ScreenId, label: 'Project Dashboard', group: 'Workspace', icon: LayoutDashboard },
    { id: 'project_doctor' as ScreenId, label: 'Project Doctor', group: 'Project Intelligence', icon: Stethoscope },
    { id: 'error_center' as ScreenId, label: 'Error Center', group: 'Project Intelligence', icon: CircleAlert },
    { id: 'feature_builder' as ScreenId, label: 'Feature Builder', group: 'Project Intelligence', icon: WandSparkles },
    { id: 'build_guide' as ScreenId, label: 'Build With DevMentor', group: 'Build Execution', icon: Sparkles },
    { id: 'vibe_workspace' as ScreenId, label: 'Vibe Workspace', group: 'Build Execution', icon: Code2 },
    { id: 'architecture_spec' as ScreenId, label: 'Architecture Hub', group: 'Architecture', icon: Layers },
    { id: 'specification' as ScreenId, label: 'Specification', group: 'Architecture', icon: FileCode },
    { id: 'learn' as ScreenId, label: 'Learning Universe', group: 'Developer Growth', icon: BookOpen },
    { id: 'practice' as ScreenId, label: 'Coding Practice', group: 'Developer Growth', icon: Code2 },
    { id: 'projects' as ScreenId, label: 'Projects', group: 'Developer Growth', icon: FolderKanban },
    { id: 'skills' as ScreenId, label: 'Skill Galaxy', group: 'Developer Growth', icon: Orbit },
    { id: 'achievements' as ScreenId, label: 'Achievements', group: 'Developer Growth', icon: Trophy },
    { id: 'analytics' as ScreenId, label: 'Progress Analytics', group: 'Developer Growth', icon: BarChart3 },
    { id: 'profile' as ScreenId, label: 'Developer Profile', group: 'Developer Growth', icon: UserRound },
    { id: 'settings' as ScreenId, label: 'Settings', group: 'System', icon: SettingsIcon },
    { id: 'notifications' as ScreenId, label: 'Notifications', group: 'Communication', icon: BellRing },
    { id: 'whats_new' as ScreenId, label: "What's New", group: 'Communication', icon: Sparkles },
    { id: 'ai_copilot' as ScreenId, label: 'Mentor AI Chat', group: 'AI Workflow', icon: DevMentorLogoIcon },
    { id: 'ai_lab' as ScreenId, label: 'Mentor AI Lab', group: 'AI Workflow', icon: DevMentorLogoIcon },
    { id: 'roadmap' as ScreenId, label: 'Development Roadmap', group: 'Build Execution', icon: MapPin },
    { id: 'security' as ScreenId, label: 'Security Controls', group: 'Production Readiness', icon: ShieldCheck },
    { id: 'repository_health' as ScreenId, label: 'Repository Scanner', group: 'Production Readiness', icon: ShieldCheck },
    { id: 'prompt_generator' as ScreenId, label: 'Prompt Studio', group: 'AI Workflow', icon: Sparkles },
    { id: 'database_planner' as ScreenId, label: 'Database Schema', group: 'Architecture', icon: Layers },
    { id: 'frontend_planner' as ScreenId, label: 'Frontend Architecture', group: 'Architecture', icon: Layers },
    { id: 'backend_planner' as ScreenId, label: 'Backend & APIs', group: 'Architecture', icon: Layers },
    { id: 'testing' as ScreenId, label: 'QA Execution Board', group: 'Production Readiness', icon: ShieldCheck },
    { id: 'deployment' as ScreenId, label: 'Release Pipeline', group: 'Production Readiness', icon: ShieldCheck },
  ], []);

  const allSearchItems = useMemo(() => [
    ...commandItems.map((item) => ({ ...item, screen:item.id, id:`screen:${item.id}` })),
    ...dynamicSearchItems,
  ], [commandItems, dynamicSearchItems]);
  const filteredItems = allSearchItems.filter((item) => query.toLowerCase().split(/\s+/).filter(Boolean).every(word=>`${item.label} ${item.group}`.toLowerCase().includes(word)||(word.endsWith('s')&&word.length>4&&`${item.label} ${item.group}`.toLowerCase().includes(word.slice(0,-1))))).slice(0, 60);

  useEffect(() => {
    if (!isCommandOpen) return;
    let active = true;
    Promise.all([
      import('../data/academy/learningCatalog'),
      import('../data/academy/practiceCatalog'),
      import('../data/designs/catalog'),
      import('../data/designs/learning'),
      import('../data/academy/resources'),
    ]).then(([learning, practice, designs, designLearning, resources]) => {
      if (!active) return;
      const courseItems = learning.academyCourses.flatMap((course) => [
        { id:`course:${course.id}`, screen:'learn' as ScreenId, label:course.title, group:`Course · ${course.category}`, icon:BookOpen, kind:'course' as const, target:course.id },
        ...course.lessons.map((lesson) => ({ id:`lesson:${course.id}:${lesson.id}`, screen:'learn' as ScreenId, label:lesson.title, group:`Lesson · ${course.title} · ${lesson.whatYouLearn.join(' ')}`, icon:BookOpen, kind:'lesson' as const, target:`${course.id}:${lesson.id}` })),
      ]);
      const problemItems = practice.practiceProblems.map((problem) => ({ id:`problem:${problem.id}`, screen:'practice' as ScreenId, label:`${problem.id} · ${problem.title}`, group:`Problem · ${problem.difficulty} · ${problem.supportedLanguages.map(l=>l==='cpp'?'C++':l==='c'?'C':l).join(' ')} · ${problem.topics.join(' · ')}`, icon:Code2, kind:'problem' as const, target:problem.slug }));
      const findingItems = Array.isArray(repositoryReport?.findings) ? repositoryReport.findings.map((finding:any,index:number) => ({ id:`finding:${finding.id || index}`, screen:'repository_health' as ScreenId, label:finding.title || 'Repository finding', group:`Repository Finding · ${finding.severity || 'Issue'}`, icon:ShieldCheck, kind:'finding' as const })) : [];
      const designItems=designs.designConcepts.map(d=>({id:`design:${d.id}`,screen:'uiux_planner' as ScreenId,label:d.title,group:`Design · ${d.dimension} · ${d.tags.join(' ')}`,icon:Layers,kind:'design' as const,target:d.id}));
      const designLessons=designLearning.designLessons.map(l=>({id:`designLesson:${l.id}`,screen:'uiux_planner' as ScreenId,label:l.title,group:'Design lesson · UI/UX',icon:BookOpen,kind:'designLesson' as const,target:l.id}));
      const resourceItems=resources.learningResources.map((r,index)=>({id:`resource:${index}`,screen:'learn' as ScreenId,label:r.resourceTitle,group:`Resource · ${r.language} · ${r.topic}`,icon:BookOpen,kind:'resource' as const,target:r.sourceUrl}));
      setDynamicSearchItems([...courseItems,...problemItems,...designItems,...designLessons,...resourceItems,...findingItems]);
    }).catch(() => setDynamicSearchItems([]));
    return () => { active = false; };
  }, [isCommandOpen, repositoryReport]);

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

  const go = (item: (typeof allSearchItems)[number]) => {
    const kind = 'kind' in item ? item.kind : undefined;
    const target = 'target' in item ? item.target : undefined;
    if(kind==='resource'&&target){window.open(target,'_blank','noopener,noreferrer');setIsCommandOpen(false);return;}
    if((kind==='design'||kind==='designLesson')&&target)storage.setItem('devmentor_design_target',`${kind==='design'?'design':'lesson'}:${target}`);
    if (kind === 'problem' && target) storage.setItem('devmentor_practice_target', target);
    if ((kind === 'course' || kind === 'lesson') && target) storage.setItem('devmentor_academy_target', target);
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
            <button onClick={onToggleSidebarMobile} className="lg:hidden p-2.5 text-slate-400 hover:text-white rounded-lg border border-transparent hover:border-violet-400/20" aria-label="Toggle navigation sidebar">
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

        <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 overflow-hidden whitespace-nowrap">
          {isProjectView ? (
            <>
              <span className="text-slate-600">Project</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              {allProjects.length > 0 ? <select value={activeProject.id} onChange={(e) => { const found = allProjects.find((p) => p.id === e.target.value); if (found) onSelectProject(found); }} className="bg-transparent text-slate-200 border border-violet-400/15 rounded-lg px-2 py-1 text-xs font-medium cursor-pointer max-w-[220px] truncate">
                {allProjects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select> : <span className="text-slate-500">No active project</span>}
              <ChevronRight className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <span className="text-slate-200 font-medium">{screenTitleMap[currentScreen]}</span>
            </>
          ) : (
            <nav className="flex items-center gap-1 p-1 rounded-xl border border-white/5 bg-black/10">
              {[
                ['landing', 'Home'],
                ['learn', 'Learn'],
                ['practice', 'Practice'],
                ['projects', 'Projects'],
                ['ai_copilot', 'AI Mentor'],
                ['roadmap', 'Roadmap'],
                ['dashboard', 'Dashboard'],
              ].map(([id, label]) => (
                <button key={id} onClick={() => onNavigate(id as ScreenId)} className={`px-3 py-1.5 rounded-lg text-xs ${currentScreen === id ? 'bg-violet-500/14 text-violet-200 border border-violet-400/20 shadow-[inset_0_1px_0_rgba(255,255,255,.04)]' : 'text-slate-500 hover:text-white'}`}>{label}</button>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => setIsCommandOpen(true)} className="hidden sm:flex items-center gap-2 h-8 px-2.5 rounded-lg text-[10px] text-slate-500 bg-black/10 border border-white/5 hover:border-violet-400/20 hover:text-slate-300" title="Search (⌘K)">
            <Search className="w-3.5 h-3.5" /><span className="hidden lg:inline">Search</span><span className="hidden lg:inline font-mono text-[9px] border border-white/8 rounded px-1">⌘K</span>
          </button>

          <NotificationBell onNavigate={onNavigate} />

          {isProjectView && allProjects.length > 0 && (
            <button onClick={onOpenExport} className="h-8 flex items-center gap-1.5 px-2.5 text-xs font-medium text-slate-300 bg-black/10 border border-white/5 rounded-lg hover:border-violet-400/20 hover:text-white" title="Export Blueprint">
              <Download className="w-3.5 h-3.5" /><span className="hidden lg:inline">Export</span>
            </button>
          )}

          <button onClick={() => onNavigate('create_project')} className="h-8 flex items-center gap-1.5 px-2.5 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 rounded-lg border border-violet-400/20 shadow-[0_8px_24px_rgba(124,58,237,.18)]">
            <Plus className="w-3.5 h-3.5" /><span className="hidden lg:inline">New Project</span>
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-white/5">
              <Avatar src={user.photoURL} label={user.displayName || user.email || 'User'} className="w-7 h-7 rounded-lg border border-violet-400/30 object-cover shadow-[0_0_14px_rgba(139,92,246,.12)] text-xs" />
              <button onClick={signOut} className="p-1.5 text-slate-600 hover:text-rose-300 rounded-lg" title="Sign Out" aria-label="Sign Out"><LogOut className="w-3.5 h-3.5" /></button>
            </div>
          ) : (
            <button onClick={() => onNavigate('login')} className="h-8 flex items-center gap-1.5 px-2.5 text-xs font-medium text-slate-200 bg-black/10 border border-white/5 hover:border-violet-400/20 rounded-lg"><LogIn className="w-3.5 h-3.5 text-violet-300" /><span className="hidden sm:inline">Sign In</span></button>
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
              <input aria-label="Search DevMentor" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search courses, lessons, problems, projects, repository findings…" className="flex-1 bg-transparent! border-0! shadow-none! outline-none! text-sm text-white placeholder-slate-600" />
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
