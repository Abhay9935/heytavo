import { storage } from '../utils/browserStorage';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import {
  LayoutDashboard, FileCode, Layers, Server, Database, Palette, Bot, Terminal,
  MapPin, ShieldCheck, CheckCircle2, Rocket, X, Sparkles, Lock, BookOpen, Code2,
  FolderKanban, Orbit, Trophy, BarChart3, UserRound, Settings, Stethoscope,
  CircleAlert, WandSparkles, Search, ChevronDown,
} from 'lucide-react';
import type { Project, ScreenId } from '../types/blueprint';
import { isRealProject } from '../data/emptyProject';
import { DevMentorLogoIcon } from './brand/DevMentorLogo';
import '../styles/sidebar.css';

interface SidebarProps {
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  activeProject: Project;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}
interface NavItem { id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string; }
interface NavSection { title: string; items: NavItem[]; collapsible?: boolean; }

const collapseKey = 'devmentor_sidebar_collapsed_groups';
const badgeClass = (badge?: string) => {
  if (!badge) return '';
  const value = badge.toLowerCase();
  if (/^\d+$/.test(value)) return 'dm-badge-number';
  if (value === 'live') return 'dm-badge-live';
  if (value === 'plan') return 'dm-badge-plan';
  if (value === 'derived') return 'dm-badge-derived';
  if (value === 'living') return 'dm-badge-living';
  return '';
};

export const Sidebar: React.FC<SidebarProps> = ({ currentScreen, onNavigate, activeProject, isOpenMobile, onCloseMobile }) => {
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onCloseMobile);
  closeRef.current = onCloseMobile;
  const closeDrawer = useCallback(() => closeRef.current(), []);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width:1023px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width:1023px)');
    const update = () => { setMobile(media.matches); if (!media.matches) closeRef.current(); };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useModalFocus(asideRef, mobile && isOpenMobile, closeDrawer);
  const hasProject=isRealProject(activeProject);
  const sections = useMemo<NavSection[]>(() => [
    { title:'Overview', items:[{ id:'dashboard', label:'Project Overview', icon:LayoutDashboard }] },
    { title:'Project Intelligence', items:[
      { id:'project_doctor', label:'Project Doctor', icon:Stethoscope, badge:'Derived' },
      { id:'error_center', label:'Error Center', icon:CircleAlert, badge:'Live' },
      { id:'feature_builder', label:'Feature Builder', icon:WandSparkles, badge:'Plan' },
    ]},
    { title:'Developer Growth', items:[
      { id:'learn', label:'Learn', icon:BookOpen }, { id:'practice', label:'Coding Practice', icon:Code2 },
      { id:'projects', label:'Projects', icon:FolderKanban }, { id:'skills', label:'Skill Galaxy', icon:Orbit },
      { id:'achievements', label:'Achievements', icon:Trophy }, { id:'analytics', label:'Analytics', icon:BarChart3 },
      { id:'profile', label:'Profile', icon:UserRound }, { id:'settings', label:'Settings', icon:Settings },
    ]},
    { title:'Architecture & Spec', collapsible:true, items:[
      { id:'architecture_spec', label:'Architecture Hub', icon:Layers, badge:'Living' },
      { id:'specification', label:'Specification', icon:FileCode, badge:'Contract' },
      { id:'pages_planner', label:'Required Pages', icon:FileCode, badge:hasProject?String(activeProject.blueprint.pages.length):'—' },
      { id:'frontend_planner', label:'Frontend Planner', icon:Layers },
      { id:'backend_planner', label:'Backend & APIs', icon:Server, badge:hasProject?String(activeProject.blueprint.backend.endpoints.length):'—' },
      { id:'database_planner', label:'Database Schema', icon:Database, badge:hasProject?String(activeProject.blueprint.database?.tables?.length || 0):'—' },
      { id:'auth_planner', label:'Authentication', icon:Lock, badge:hasProject?(activeProject.blueprint.authentication?.needed ? 'Required' : 'Public'):'—' },
      { id:'uiux_planner', label:'UI/UX System', icon:Palette },
    ]},
    { title:'AI-Assisted Workflow', collapsible:true, items:[
      { id:'ai_copilot', label:'Mentor AI Chat', icon:DevMentorLogoIcon, badge:'Chat' },
      { id:'ai_lab', label:'Mentor AI Lab', icon:DevMentorLogoIcon, badge:'Experiments' },
      { id:'ai_tools', label:'AI Tool Finder', icon:Bot, badge:'Discover' },
      { id:'prompt_generator', label:'Prompt Studio', icon:Terminal, badge:'Compose' },
    ]},
    { title:'Build Execution', collapsible:true, items:[
      { id:'build_guide', label:'Build With DevMentor', icon:Sparkles, badge:'Guide' },
      { id:'roadmap', label:'Development Roadmap', icon:MapPin, badge:'Execute' },
      { id:'vibe_workspace', label:'Vibe Workspace', icon:Code2, badge:'Preview' },
    ]},
    { title:'Production Readiness', collapsible:true, items:[
      { id:'repository_health', label:'Repository Scanner', icon:ShieldCheck, badge:'Code' },
      { id:'security', label:'Security Controls', icon:ShieldCheck, badge:'Threats' },
      { id:'testing', label:'QA Execution', icon:CheckCircle2, badge:'Tests' },
      { id:'deployment', label:'Release Pipeline', icon:Rocket, badge:'Launch' },
    ]},
  ], [activeProject,hasProject]);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try { const value = JSON.parse(storage.getItem(collapseKey) || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; }
  });
  useEffect(() => {
    const currentSection = sections.find((section) => section.items.some((item) => item.id === currentScreen));
    if (currentSection?.collapsible && collapsed[currentSection.title]) {
      setCollapsed((prev) => ({ ...prev, [currentSection.title]: false }));
    }
  }, [currentScreen, sections]);
  useEffect(() => { try { storage.setItem(collapseKey, JSON.stringify(collapsed)); } catch {} }, [collapsed]);

  const tasks = activeProject.blueprint.roadmap.flatMap((phase) => phase.tasks);
  const completed = tasks.filter((task) => task.completed).length;
  const roadmapProgress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const stack = hasProject ? `${activeProject.blueprint.overview.recommendedStack.frontend.split(' ')[0]} + ${activeProject.blueprint.overview.recommendedStack.database.split(' ')[0]}` : 'Create a project';
  const projectSubtitle = activeProject.appType || activeProject.appIdea || activeProject.blueprint.overview.tagline;

  const openCommandSearch = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key:'k', code:'KeyK', metaKey:true, ctrlKey:true, bubbles:true }));
    if (isOpenMobile) onCloseMobile();
  };
  const navigate = (screen: ScreenId) => { onNavigate(screen); if (isOpenMobile) onCloseMobile(); };
  const toggleSection = (title: string) => setCollapsed((prev) => ({ ...prev, [title]: !prev[title] }));
  const trackPointer = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--sidebar-x', `${((event.clientX - rect.left) / rect.width) * 100}%`);
  };

  return <>
    {isOpenMobile && <div onClick={onCloseMobile} className="fixed inset-0 bg-black/65 backdrop-blur-sm z-40 lg:hidden" aria-hidden="true" />}
    <aside ref={asideRef} className={`dm-sidebar ${isOpenMobile ? 'is-open' : ''}`} role={mobile && isOpenMobile ? 'dialog' : undefined} aria-modal={mobile && isOpenMobile || undefined} inert={mobile && !isOpenMobile || undefined} tabIndex={-1} aria-label="DevMentor workspace navigation">
      <div className="dm-sidebar-circuit" aria-hidden="true" />
      <div className="dm-sidebar-top">
        <div className="flex items-center gap-2">
          <button className="dm-sidebar-search" onClick={openCommandSearch} aria-label="Search DevMentor tools using command palette"><Search className="w-3.5 h-3.5" /><span>Search tools</span><kbd>⌘K</kbd></button>
          <button onClick={onCloseMobile} className="dm-sidebar-close lg:hidden" aria-label="Close sidebar"><X className="w-4 h-4" /></button>
        </div>
        <button className="dm-project-card" onClick={() => navigate('dashboard')} aria-label={`Open active project ${activeProject.title}`}>
          <div className="dm-project-meta"><span><Sparkles className="w-3 h-3" />Active Project</span><span>Context</span></div>
          <div className="dm-project-title" title={activeProject.title}>{activeProject.title}</div>
          <div className="dm-project-subtitle" title={projectSubtitle}>{projectSubtitle}</div>
          <div className="dm-project-progress-head"><span>Roadmap</span><strong>{roadmapProgress}%</strong></div>
          <div className="dm-project-progress" aria-label={`Roadmap ${roadmapProgress}% complete`}><i style={{ width:`${roadmapProgress}%` }} /></div>
        </button>
      </div>

      <nav className="dm-sidebar-nav" aria-label="Workspace sections">
        {sections.map((section, sectionIndex) => {
          const isCollapsed = Boolean(collapsed[section.title]);
          return <section key={section.title} className={`dm-nav-section ${isCollapsed ? 'is-collapsed' : ''}`}>
            {section.collapsible ? <button className="dm-nav-section-head" onClick={() => toggleSection(section.title)} aria-expanded={!isCollapsed} aria-controls={`sidebar-section-${sectionIndex}`}>
              <span className="dm-nav-section-index">{String(sectionIndex + 1).padStart(2,'0')} /</span><span className="dm-nav-section-title">{section.title}</span><ChevronDown className="dm-nav-section-chevron" />
            </button> : <div className="dm-nav-section-head"><span className="dm-nav-section-index">{String(sectionIndex + 1).padStart(2,'0')} /</span><span className="dm-nav-section-title">{section.title}</span></div>}
            <div id={`sidebar-section-${sectionIndex}`} className="dm-nav-items" aria-hidden={isCollapsed || undefined}>
              {section.items.map((item) => {
                const Icon = item.icon; const isActive = currentScreen === item.id;
                return <button data-screen-link={item.id} key={item.id} tabIndex={isCollapsed ? -1 : 0} onClick={() => navigate(item.id)} onPointerMove={trackPointer} aria-current={isActive ? 'page' : undefined} className={`dm-nav-item ${isActive ? 'is-active' : ''}`} title={item.label}>
                  <span className="dm-nav-main"><Icon className="dm-nav-icon" /><span className="dm-nav-label">{item.label}</span></span>
                  {item.badge && <span className={`dm-nav-badge ${badgeClass(item.badge)}`} title={item.badge}>{item.badge}</span>}
                </button>;
              })}
            </div>
          </section>;
        })}
      </nav>

      <div className="dm-sidebar-bottom">
        <div className="dm-sidebar-core-status"><strong>DM CORE</strong><span className="dm-core-online"><i />ONLINE</span></div>
        <div className="dm-core-project"><span>{hasProject?activeProject.experienceLevel.replaceAll('_',' '):'no project'}</span><span title={stack}>{stack}</span></div>
      </div>
    </aside>
  </>;
};
