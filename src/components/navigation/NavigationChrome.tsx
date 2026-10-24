import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, FolderKanban, Home, LayoutDashboard, MoreHorizontal, X } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';

const labels: Record<ScreenId, string> = {
  landing: 'Home', login: 'Sign In', create_project: 'Create Project', dashboard: 'Dashboard', architecture_spec: 'Architecture Hub', specification: 'Specification',
  pages_planner: 'Required Pages', frontend_planner: 'Frontend', backend_planner: 'Backend & APIs',
  database_planner: 'Database', auth_planner: 'Authentication', uiux_planner: 'UI/UX', learn: 'Learn',
  courses: 'Courses', practice: 'Practice', code_editor: 'Code Workspace', projects: 'Projects', skills: 'Skills',
  profile: 'Profile', achievements: 'Achievements', analytics: 'Analytics', settings: 'Settings', ai_tools: 'AI Tool Finder',
  ai_copilot: 'Mentor AI Chat', ai_lab: 'Mentor AI Lab', prompt_generator: 'Prompt Studio', build_guide: 'Build With DevMentor', roadmap: 'Development Roadmap', security: 'Security Controls',
  testing: 'QA Execution', deployment: 'Release Pipeline', repository_health: 'Repository Scanner', project_doctor: 'Project Doctor', error_center: 'Error Center', feature_builder: 'Feature Builder', vibe_workspace: 'Vibe Workspace', notifications: 'Notifications', whats_new: "What's New",
};

export const parentScreen: Partial<Record<ScreenId, ScreenId>> = {
  login: 'landing', create_project: 'landing', dashboard: 'landing', learn: 'landing', practice: 'landing', projects: 'landing',
  courses: 'learn', code_editor: 'practice', skills: 'dashboard', profile: 'dashboard', achievements: 'dashboard', analytics: 'dashboard', settings: 'dashboard',
  architecture_spec: 'dashboard', specification: 'dashboard', pages_planner: 'dashboard', frontend_planner: 'dashboard', backend_planner: 'dashboard', database_planner: 'dashboard', auth_planner: 'dashboard',
  uiux_planner: 'dashboard', ai_tools: 'dashboard', ai_copilot: 'dashboard', ai_lab: 'dashboard', prompt_generator: 'dashboard', build_guide: 'dashboard', roadmap: 'dashboard', security: 'dashboard',
  testing: 'dashboard', deployment: 'dashboard', repository_health: 'dashboard', project_doctor: 'dashboard', error_center: 'dashboard', feature_builder: 'dashboard', vibe_workspace: 'dashboard', notifications: 'dashboard', whats_new: 'notifications',
};

function breadcrumbTrail(screen: ScreenId): ScreenId[] {
  const chain: ScreenId[] = [];
  let cursor: ScreenId | undefined = screen;
  const seen = new Set<ScreenId>();
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor); chain.unshift(cursor); cursor = parentScreen[cursor];
  }
  if (chain[0] !== 'landing') chain.unshift('landing');
  return chain;
}

export const PageNavigationBar: React.FC<{ currentScreen: ScreenId; canGoBack: boolean; onBack: () => void; onNavigate: (screen: ScreenId) => void }> = ({ currentScreen, canGoBack, onBack, onNavigate }) => {
  if (currentScreen === 'landing') return null;
  const crumbs = breadcrumbTrail(currentScreen);
  const parent = parentScreen[currentScreen];
  const backLabel = canGoBack ? 'Back' : parent ? `Back to ${labels[parent]}` : 'Back';
  return (
    <div className="mb-5 py-2 px-1 -mx-1 rounded-2xl bg-slate-950/55 backdrop-blur-xl flex flex-col gap-2" aria-label="Page navigation">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={onBack} disabled={!canGoBack && !parent} className="min-h-10 px-3 rounded-xl glass-panel flex items-center gap-2 text-xs text-slate-300 hover:text-white disabled:opacity-40" aria-label={backLabel}>
          <ArrowLeft className="w-4 h-4" /> {backLabel}
        </button>
        <div className="flex items-center gap-1.5">
          <button onClick={() => onNavigate('landing')} className="min-h-10 px-3 rounded-xl border border-white/5 bg-black/10 text-xs text-slate-400 hover:text-white flex items-center gap-1.5"><Home className="w-3.5 h-3.5" /> Home</button>
          <button onClick={() => onNavigate('dashboard')} className="min-h-10 px-3 rounded-xl border border-white/5 bg-black/10 text-xs text-slate-400 hover:text-white flex items-center gap-1.5"><LayoutDashboard className="w-3.5 h-3.5" /> Dashboard</button>
        </div>
      </div>
      <nav className="flex items-center gap-1 text-[10px] text-slate-600 overflow-x-auto" aria-label="Breadcrumb">
        {crumbs.map((crumb, index) => <React.Fragment key={crumb}><button onClick={() => onNavigate(crumb)} aria-current={crumb === currentScreen ? 'page' : undefined} className={`whitespace-nowrap hover:text-violet-200 ${crumb === currentScreen ? 'text-slate-300 font-semibold' : ''}`}>{labels[crumb]}</button>{index < crumbs.length - 1 && <ChevronRight className="w-3 h-3 shrink-0" />}</React.Fragment>)}
      </nav>
    </div>
  );
};

export const MobileBottomNav: React.FC<{ currentScreen: ScreenId; onNavigate: (screen: ScreenId) => void }> = ({ currentScreen, onNavigate }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const main: Array<[ScreenId, string, React.ComponentType<{ className?: string }>]> = [['landing','Home',Home],['dashboard','Dashboard',LayoutDashboard],['ai_copilot','AI',DevMentorLogoIcon],['projects','Projects',FolderKanban]];
  const more: Array<[ScreenId,string]> = [['build_guide','Build Guide'],['notifications','Notifications'],['whats_new',"What's New"],['learn','Learn'],['practice','Practice'],['vibe_workspace','Vibe Workspace'],['project_doctor','Project Doctor'],['error_center','Error Center'],['repository_health','Repository'],['roadmap','Roadmap'],['achievements','Achievements'],['settings','Settings']];
  return <>
    {moreOpen && <div className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setMoreOpen(false)}><div className="absolute bottom-20 inset-x-3 glass-panel rounded-2xl p-3" onClick={(e)=>e.stopPropagation()}><div className="flex items-center justify-between px-2 py-1 text-xs font-semibold text-white">More destinations <button onClick={()=>setMoreOpen(false)} aria-label="Close more menu"><X className="w-4 h-4" /></button></div><div className="grid grid-cols-2 gap-2 mt-2">{more.map(([id,label])=><button key={id} onClick={()=>{onNavigate(id);setMoreOpen(false);}} className={`min-h-12 rounded-xl border text-xs ${currentScreen===id?'border-violet-400/30 bg-violet-500/12 text-violet-100':'border-white/5 bg-black/10 text-slate-400'}`}>{label}</button>)}</div></div></div>}
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 spatial-header border-t border-white/5 flex items-stretch justify-around px-1" aria-label="Mobile navigation">
      {main.map(([id,label,Icon])=><button key={id} onClick={()=>onNavigate(id)} aria-current={currentScreen===id?'page':undefined} className={`min-w-0 flex-1 flex flex-col items-center justify-center gap-1 text-[9px] ${currentScreen===id?'text-violet-200':'text-slate-500'}`}><Icon className="w-4 h-4" /><span>{label}</span></button>)}
      <button onClick={()=>setMoreOpen(true)} className="min-w-0 flex-1 flex flex-col items-center justify-center gap-1 text-[9px] text-slate-500"><MoreHorizontal className="w-4 h-4" /><span>More</span></button>
    </nav>
  </>;
};

export { labels as screenLabels };
