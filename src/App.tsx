/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Project, ScreenId } from './types/blueprint';
import { EMPTY_PROJECT, isRealProject } from './data/emptyProject';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ExportModal } from './components/ExportModal';
import { AuthProvider, useAuth } from './firebase/authContext';
import { deleteProjectForUser, getUserProjects, recordRoadmapProgress, updateProjectWithBlueprint } from './firebase/firestoreService';
import { SpatialBackground } from './components/ui/SpatialBackground';
import { DevMentorLogo } from './components/brand/DevMentorLogo';
import { MobileBottomNav, PageNavigationBar, parentScreen } from './components/navigation/NavigationChrome';
import { CopilotDock } from './components/copilot/CopilotDock';
import { hydrateActivitiesFromFirestore, recordActivity, recordErrorActivity } from './utils/activityStore';
import { hydrateProjectWorkspaceState } from './firebase/projectWorkspaceStateService';
import { hydrateRepositoryScan } from './firebase/repositoryScanService';

// Route-level code splitting keeps the initial download small for global users.
// A LAN/Vite session can briefly miss a dynamically imported module while HMR or a
// dev-server restart is settling. Retry once before surfacing the workspace boundary.
const lazyRoute = <T extends React.ComponentType<any>>(loader: () => Promise<{ default: T }>) =>
  lazy(async () => {
    try {
      return await loader();
    } catch (firstError) {
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      try {
        return await loader();
      } catch (secondError) {
        console.error('DevMentor route module failed after retry:', secondError, { firstError });
        throw secondError;
      }
    }
  });

const LandingScreen = lazyRoute(() => import('./components/screens/LandingScreen').then((m) => ({ default: m.LandingScreen })));
const LoginScreen = lazyRoute(() => import('./components/screens/LoginScreen').then((m) => ({ default: m.LoginScreen })));
const CreateProjectScreen = lazyRoute(() => import('./components/screens/CreateProjectScreen').then((m) => ({ default: m.CreateProjectScreen })));
const DashboardScreen = lazyRoute(() => import('./components/screens/DashboardScreen').then((m) => ({ default: m.DashboardScreen })));
const ArchitectureSpecScreen = lazyRoute(() => import('./components/screens/ArchitectureSpecScreen').then((m) => ({ default: m.ArchitectureSpecScreen })));
const SpecificationScreen = lazyRoute(() => import('./components/screens/SpecificationScreen').then((m) => ({ default: m.SpecificationScreen })));
const PagesPlannerScreen = lazyRoute(() => import('./components/screens/PagesPlannerScreen').then((m) => ({ default: m.PagesPlannerScreen })));
const FrontendPlannerScreen = lazyRoute(() => import('./components/screens/FrontendPlannerScreen').then((m) => ({ default: m.FrontendPlannerScreen })));
const BackendPlannerScreen = lazyRoute(() => import('./components/screens/BackendPlannerScreen').then((m) => ({ default: m.BackendPlannerScreen })));
const DatabasePlannerScreen = lazyRoute(() => import('./components/screens/DatabasePlannerScreen').then((m) => ({ default: m.DatabasePlannerScreen })));
const AuthPlannerScreen = lazyRoute(() => import('./components/screens/AuthPlannerScreen').then((m) => ({ default: m.AuthPlannerScreen })));
const UIUXPlannerScreen = lazyRoute(() => import('./components/screens/UIUXPlannerScreen').then((m) => ({ default: m.UIUXPlannerScreen })));
const AIToolsAdvisorScreen = lazyRoute(() => import('./components/screens/AIToolsAdvisorScreen').then((m) => ({ default: m.AIToolsAdvisorScreen })));
const ProjectsScreen = lazyRoute(() => import('./components/screens/ProjectsScreen').then((m) => ({ default: m.ProjectsScreen })));
const SkillGalaxyScreen = lazyRoute(() => import('./components/screens/SkillGalaxyScreen').then((m) => ({ default: m.SkillGalaxyScreen })));
const AchievementsScreen = lazyRoute(() => import('./components/screens/AchievementsScreen').then((m) => ({ default: m.AchievementsScreen })));
const AnalyticsScreen = lazyRoute(() => import('./components/screens/AnalyticsScreen').then((m) => ({ default: m.AnalyticsScreen })));
const ProfileScreen = lazyRoute(() => import('./components/screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen })));
const SettingsScreen = lazyRoute(() => import('./components/screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen })));
const AcademyScreen = lazyRoute(() => import('./components/screens/AcademyScreen').then((m) => ({ default: m.AcademyScreen })));
const PracticeScreen = lazyRoute(() => import('./components/screens/PracticeScreen').then((m) => ({ default: m.PracticeScreen })));
const AICopilotScreen = lazyRoute(() => import('./components/screens/AICopilotScreen').then((m) => ({ default: m.AICopilotScreen })));
const AIInnovationLabScreen = lazyRoute(() => import('./components/screens/AIInnovationLabScreen').then((m) => ({ default: m.AIInnovationLabScreen })));
const PromptGeneratorScreen = lazyRoute(() => import('./components/screens/PromptGeneratorScreen').then((m) => ({ default: m.PromptGeneratorScreen })));
const BuildGuideScreen = lazyRoute(() => import('./components/screens/BuildGuideScreen').then((m) => ({ default: m.BuildGuideScreen })));
const RoadmapScreen = lazyRoute(() => import('./components/screens/RoadmapScreen').then((m) => ({ default: m.RoadmapScreen })));
const SecurityScreen = lazyRoute(() => import('./components/screens/SecurityScreen').then((m) => ({ default: m.SecurityScreen })));
const TestingScreen = lazyRoute(() => import('./components/screens/TestingScreen').then((m) => ({ default: m.TestingScreen })));
const DeploymentScreen = lazyRoute(() => import('./components/screens/DeploymentScreen').then((m) => ({ default: m.DeploymentScreen })));
const RepositoryHealthScreen = lazyRoute(() => import('./components/screens/RepositoryHealthScreen').then((m) => ({ default: m.RepositoryHealthScreen })));
const ProjectDoctorScreen = lazyRoute(() => import('./components/screens/ProjectDoctorScreen').then((m) => ({ default: m.ProjectDoctorScreen })));
const ErrorCenterScreen = lazyRoute(() => import('./components/screens/ErrorCenterScreen').then((m) => ({ default: m.ErrorCenterScreen })));
const FeatureBuilderScreen = lazyRoute(() => import('./components/screens/FeatureBuilderScreen').then((m) => ({ default: m.FeatureBuilderScreen })));
const VibeWorkspaceScreen = lazyRoute(() => import('./components/screens/VibeWorkspaceScreen').then((m) => ({ default: m.VibeWorkspaceScreen })));
const NotificationsScreen = lazyRoute(() => import('./components/screens/NotificationsScreen').then((m) => ({ default: m.NotificationsScreen })));
const WhatsNewScreen = lazyRoute(() => import('./components/screens/WhatsNewScreen').then((m) => ({ default: m.WhatsNewScreen })));


function ScreenLoader() {
  return (
    <div className="min-h-[240px] flex flex-col items-center justify-center gap-3 text-slate-400" role="status" aria-live="polite">
      <DevMentorLogo variant="icon" size="md" animated className="dm-logo-loading" decorative />
      <span className="text-sm">Loading your DevMentor workspace…</span>
    </div>
  );
}

class WorkspaceErrorBoundary extends React.Component<
  { children: React.ReactNode; onNavigate: (screen: ScreenId) => void },
  { hasError: boolean; errorMessage: string }
> {
  state = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error?.message || 'Unknown workspace error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('DevMentor workspace screen crashed:', error, info);
    try {
      localStorage.setItem('devmentor_last_screen_error', JSON.stringify({
        message: error.message,
        stack: error.stack || '',
        componentStack: info.componentStack || '',
        capturedAt: new Date().toISOString(),
      }));
    } catch {
      // Debug persistence must never interfere with the recovery boundary.
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isModuleLoadFailure = /dynamically imported module|module script|failed to fetch/i.test(this.state.errorMessage);
    return (
      <div className="max-w-2xl mx-auto my-10 p-6 rounded-xl border border-rose-800/60 bg-rose-950/30 text-center space-y-4">
        <div className="text-sm font-semibold text-rose-200">
          {isModuleLoadFailure ? 'This workspace section could not finish loading.' : 'This workspace screen hit an unexpected error.'}
        </div>
        <p className="text-xs text-slate-300">
          {isModuleLoadFailure
            ? 'DevMentor will keep your project intact. Reload this section after the network or development server reconnects.'
            : 'Your project is still available. Return to Dashboard and open another section while DevMentor keeps the rest of the app running.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-md bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white">Reload Screen</button>
          <button onClick={() => this.props.onNavigate('dashboard')} className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white">Dashboard</button>
          <button onClick={() => this.props.onNavigate('landing')} className="px-4 py-2 rounded-md border border-slate-700 bg-slate-900 text-xs font-semibold text-slate-200">Home</button>
        </div>
      </div>
    );
  }
}

const validScreenIds: ScreenId[] = [
  'landing','login','create_project','dashboard','architecture_spec','specification','pages_planner','frontend_planner','backend_planner','database_planner','auth_planner','uiux_planner',
  'learn','courses','practice','code_editor','projects','skills','profile','achievements','analytics','settings','ai_tools','ai_copilot','ai_lab',
  'prompt_generator','build_guide','roadmap','security','testing','deployment','repository_health','project_doctor','error_center','feature_builder','vibe_workspace','notifications','whats_new',
];

const ProjectRequiredState: React.FC<{ onNavigate: (screen: ScreenId) => void }> = ({ onNavigate }) => (
  <section className="max-w-3xl mx-auto my-10 rounded-[30px] border border-violet-400/15 bg-violet-500/[.035] p-8 text-center">
    <div className="text-[10px] uppercase tracking-[.24em] text-violet-300">PROJECT CONTEXT REQUIRED</div>
    <h1 className="text-2xl font-bold text-white mt-3">Create or open a project to use this workspace.</h1>
    <p className="text-xs text-slate-500 mt-3 leading-6">DevMentor will not fill project screens with sample architecture, fake progress, or invented readiness. Once you create a project, its saved blueprint and activity will appear here.</p>
    <div className="flex flex-wrap justify-center gap-2 mt-6">
      <button onClick={() => onNavigate('create_project')} className="px-4 py-2.5 rounded-xl bg-violet-600 text-xs font-semibold text-white">Create Project</button>
      <button onClick={() => onNavigate('projects')} className="px-4 py-2.5 rounded-xl border border-white/8 text-xs text-slate-300">Open Projects</button>
    </div>
  </section>
);

const localProjectsKey = (userId: string) => `devmentor_local_projects:${userId}`;

function readLocalProjects(userId: string): Project[] {
  try {
    const value = JSON.parse(localStorage.getItem(localProjectsKey(userId)) || '[]');
    return Array.isArray(value)
      ? value.filter((project: any) => project && typeof project.id === 'string' && project.blueprint)
      : [];
  } catch {
    return [];
  }
}

function saveLocalProjects(userId: string, projects: Project[]) {
  try {
    const owned = projects.slice(0, 25);
    localStorage.setItem(localProjectsKey(userId), JSON.stringify(owned));
  } catch {
    // Local recovery cache is best-effort only.
  }
}

function AppContent() {
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    const theme = localStorage.getItem('devmentor_theme') || 'dark';
    const resolvedTheme = theme === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : theme;
    root.dataset.devmentorTheme = resolvedTheme;
    root.dataset.devmentorAccent = localStorage.getItem('devmentor_accent') || 'violet';
    root.classList.toggle('manual-reduced-motion', localStorage.getItem('devmentor_spatial_motion') === 'off');
    const fontScale = localStorage.getItem('devmentor_font_scale') || 'medium';
    root.style.fontSize = fontScale === 'small' ? '14px' : fontScale === 'large' ? '18px' : '16px';
  }, []);

  const [currentScreen, setCurrentScreen] = useState<ScreenId>(() => {
    const deepLinked = new URLSearchParams(window.location.search).get('screen');
    if (deepLinked && validScreenIds.includes(deepLinked as ScreenId)) return deepLinked as ScreenId;
    const saved = localStorage.getItem('devmentor_current_screen');
    if (saved === 'courses') return 'learn';
    if (saved === 'code_editor') return 'practice';
    return saved && validScreenIds.includes(saved as ScreenId) ? saved as ScreenId : 'landing';
  });

  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [projectsLoadedForUser, setProjectsLoadedForUser] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);
  const [redirectNotice, setRedirectNotice] = useState<string | undefined>(undefined);
  const [navigationHistory, setNavigationHistory] = useState<ScreenId[]>([]);

  useEffect(() => {
    if (!user?.uid) return;
    hydrateActivitiesFromFirestore(user.uid).catch((error) => console.warn('Activity hydration failed:', error));
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    let timer: number | undefined;
    const syncAchievements = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        try {
          const token = await user.getIdToken();
          await fetch('/api/notifications/sync-achievements', { method:'POST', headers:{ Authorization:`Bearer ${token}` } });
        } catch (error) {
          console.warn('Achievement notification sync failed without affecting activity:', error);
        }
      }, 1400);
    };
    window.addEventListener('devmentor-activity-changed', syncAchievements);
    syncAchievements();
    return () => { window.clearTimeout(timer); window.removeEventListener('devmentor-activity-changed', syncAchievements); };
  }, [user?.uid]);

  // Sync projects from Cloud Firestore when the authenticated account changes.
  // Reset immediately so a shared browser never flashes the previous account's project data.
  useEffect(() => {
    let isMounted = true;
    localStorage.removeItem('devmentor_active_project_id');
    setAllProjects([]);
    setActiveProjectId('');
    setProjectsLoadedForUser(false);

    async function loadUserProjects() {
      if (!user?.uid) {
        if (isMounted) setProjectsLoadedForUser(true);
        return;
      }

      const activeProjectStorageKey = `devmentor_active_project_id:${user.uid}`;
      const cachedProjects = readLocalProjects(user.uid).map((project) => ({ ...project, ownerId: project.ownerId || user.uid }));
      try {
        const firestoreProjects = await getUserProjects(user.uid);
        if (!isMounted) return;

        // Firestore is canonical whenever it can be reached. Local project data is
        // only a recovery cache and must never resurrect a deleted/unsaved project.
        const canonicalProjects = firestoreProjects;

        if (canonicalProjects.length > 0) {
          setAllProjects(canonicalProjects);
          saveLocalProjects(user.uid, canonicalProjects);
          const savedActiveId = localStorage.getItem(activeProjectStorageKey);
          const found = canonicalProjects.find((project) => project.id === savedActiveId);
          const selected = found || canonicalProjects.find((project) => !project.archived) || canonicalProjects[0];
          setActiveProjectId(selected.id);
          localStorage.setItem(activeProjectStorageKey, selected.id);
        } else {
          setAllProjects([]);
          setActiveProjectId('');
        }
      } catch (err) {
        console.error('Failed to load user projects from Firestore:', err);
        if (!isMounted) return;
        if (cachedProjects.length > 0) {
          setAllProjects(cachedProjects);
          const savedActiveId = localStorage.getItem(activeProjectStorageKey);
          const selected = cachedProjects.find((project) => project.id === savedActiveId) || cachedProjects[0];
          setActiveProjectId(selected.id);
        } else {
          setAllProjects([]);
          setActiveProjectId('');
        }
      } finally {
        if (isMounted) setProjectsLoadedForUser(true);
      }
    }

    loadUserProjects();
    return () => { isMounted = false; };
  }, [user?.uid]);

  // Save currentScreen changes to localStorage
  useEffect(() => {
    localStorage.setItem('devmentor_current_screen', currentScreen);
  }, [currentScreen]);

  // Protected Route Guard: Check if screen requires authentication
  useEffect(() => {
    if (authLoading) return;

    const publicScreens: ScreenId[] = ['landing', 'login'];
    const isProtectedScreen = !publicScreens.includes(currentScreen);

    if (!user && isProtectedScreen) {
      sessionStorage.setItem('devmentor_post_login_screen', currentScreen);
      setRedirectNotice('Please sign in with Google to access this DevMentor section.');
      setCurrentScreen('login');
    } else if (user && currentScreen === 'login') {
      const pending = sessionStorage.getItem('devmentor_post_login_screen');
      sessionStorage.removeItem('devmentor_post_login_screen');
      setCurrentScreen(pending && validScreenIds.includes(pending as ScreenId) ? pending as ScreenId : 'dashboard');
    }
  }, [user, currentScreen, authLoading]);

  // Missing project data stays genuinely empty. We never inject a bundled demo
  // project or synthesize unsaved architecture merely to keep a screen populated.
  const activeProject = allProjects.find((p) => p.id === activeProjectId) || allProjects[0] || EMPTY_PROJECT;
  const hasActiveProject = isRealProject(activeProject);

  useEffect(() => {
    if (!user?.uid || !hasActiveProject) return;
    Promise.all([
      hydrateProjectWorkspaceState(user.uid, activeProject.id),
      hydrateRepositoryScan(user.uid, activeProject.id),
    ]).catch((error) => console.warn('Project evidence hydration failed:', error));
  }, [user?.uid, activeProject.id, hasActiveProject]);

  useEffect(() => {
    if (!user?.uid) return;
    const onError = (event: ErrorEvent) => recordErrorActivity(user.uid, event.message || 'Uncaught browser error', currentScreen, activeProject.id);
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason instanceof Error ? event.reason.message : String(event.reason || 'Unhandled promise rejection');
      recordErrorActivity(user.uid, reason, currentScreen, activeProject.id);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [user?.uid, currentScreen, activeProject.id]);

  const userProjects = user?.uid
    ? allProjects.filter((project) => !project.ownerId || project.ownerId === user.uid)
    : allProjects;

  const handleSelectProject = (proj: Project) => {
    setActiveProjectId(proj.id);
    if (user?.uid) localStorage.setItem(`devmentor_active_project_id:${user.uid}`, proj.id);
  };

  const handleProjectCreated = (newProject: Project) => {
    const ownedProject = user?.uid ? { ...newProject, ownerId: user.uid } : newProject;
    setAllProjects((prev) => {
      const next = [ownedProject, ...prev.filter((project) => project.id !== ownedProject.id)];
      if (user?.uid) saveLocalProjects(user.uid, next);
      return next;
    });
    setActiveProjectId(ownedProject.id);
    if (user?.uid) {
      localStorage.setItem(`devmentor_active_project_id:${user.uid}`, ownedProject.id);
      recordActivity(user.uid, { type:'project', title:'Project created', detail:`Created ${ownedProject.title}.`, projectId:ownedProject.id, screen:'dashboard', severity:'success' });
    }
  };

  const handleUpdateActiveProject = async (updated: Project) => {
    if (!user?.uid || !isRealProject(updated)) return;
    const owned = { ...updated, ownerId: user.uid, updatedAt: new Date().toISOString() };
    setAllProjects((prev) => {
      const next = prev.map((p) => (p.id === owned.id ? owned : p));
      saveLocalProjects(user.uid, next);
      return next;
    });

    try {
      await updateProjectWithBlueprint(user.uid, owned);
    } catch (error: any) {
      console.error('Project update could not be persisted:', error);
      recordErrorActivity(user.uid, `Project update failed: ${error?.message || error}`, currentScreen, owned.id);
      throw error;
    }

    const allTasks = owned.blueprint.roadmap.flatMap((phase) => phase.tasks);
    allTasks.forEach((task) => recordRoadmapProgress(user.uid, owned.id, task.id, task.completed).catch(console.error));
  };

  const handleDeleteProject = async (project: Project) => {
    if (!user?.uid || !isRealProject(project)) return;
    await deleteProjectForUser(user.uid, project.id);
    setAllProjects((prev) => {
      const next = prev.filter((item) => item.id !== project.id);
      saveLocalProjects(user.uid, next);
      const replacement = next.find((item) => !item.archived) || next[0];
      setActiveProjectId(replacement?.id || '');
      if (replacement) localStorage.setItem(`devmentor_active_project_id:${user.uid}`, replacement.id);
      else localStorage.removeItem(`devmentor_active_project_id:${user.uid}`);
      return next;
    });
    recordActivity(user.uid, { type:'project', title:'Project deleted', detail:`Deleted ${project.title}.`, screen:'projects', severity:'info' });
  };

  const navigateTo = (screen: ScreenId) => {
    const target: ScreenId = screen === 'courses' ? 'learn' : screen === 'code_editor' ? 'practice' : screen;
    if (target === currentScreen) return;
    if (!user && target !== 'landing' && target !== 'login') {
      setRedirectNotice('Please sign in with Google to access this section.');
      setNavigationHistory((prev) => [...prev.slice(-19), currentScreen]);
      setCurrentScreen('login');
      return;
    }
    setRedirectNotice(undefined);
    setNavigationHistory((prev) => [...prev.slice(-19), currentScreen]);
    setCurrentScreen(target);
  };

  const goBack = () => {
    const fallback = parentScreen[currentScreen] || 'landing';
    setNavigationHistory((prev) => {
      const copy = [...prev];
      const previous = copy.pop();
      setCurrentScreen(previous || fallback);
      return copy;
    });
  };

  // Keep protected workspaces behind authentication loading, but never block the public landing page.
  // The landing navigation updates automatically if/when Firebase resolves an existing session.
  if (authLoading && currentScreen !== 'landing') {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 p-4" role="status" aria-live="polite">
        <DevMentorLogo variant="icon" size="lg" animated className="dm-logo-loading mb-4" />
        <div className="text-sm font-medium text-slate-300">Authenticating DevMentor AI session…</div>
      </div>
    );
  }

  if (user && !projectsLoadedForUser && !['landing', 'login', 'create_project'].includes(currentScreen)) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 p-4" role="status" aria-live="polite">
        <DevMentorLogo variant="icon" size="lg" animated className="dm-logo-loading mb-4" />
        <div className="text-sm font-medium text-slate-300">Loading your DevMentor workspace…</div>
      </div>
    );
  }

  const renderActiveScreen = () => {
    const projectRequiredScreens = new Set<ScreenId>([
      'dashboard','architecture_spec','specification','pages_planner','frontend_planner','backend_planner','database_planner','auth_planner','uiux_planner',
      'skills','ai_tools','ai_copilot','ai_lab','prompt_generator','build_guide','roadmap','security','testing','deployment','repository_health',
      'project_doctor','error_center','feature_builder','vibe_workspace',
    ]);
    if (!hasActiveProject && projectRequiredScreens.has(currentScreen)) {
      return <ProjectRequiredState onNavigate={navigateTo} />;
    }
    switch (currentScreen) {
      case 'landing':
        return (
          <LandingScreen onNavigate={navigateTo} />
        );
      case 'login':
        return (
          <LoginScreen
            onNavigate={navigateTo}
            redirectNotice={redirectNotice}
          />
        );
      case 'create_project':
        return (
          <CreateProjectScreen
            onNavigate={navigateTo}
            onProjectCreated={handleProjectCreated}
          />
        );
      case 'dashboard':
        return <DashboardScreen project={activeProject} onNavigate={navigateTo} />;
      case 'architecture_spec':
        return <ArchitectureSpecScreen project={activeProject} onNavigate={navigateTo} />;
      case 'specification':
        return <SpecificationScreen project={activeProject} />;
      case 'pages_planner':
        return <PagesPlannerScreen project={activeProject} />;
      case 'frontend_planner':
        return <FrontendPlannerScreen project={activeProject} />;
      case 'backend_planner':
        return <BackendPlannerScreen project={activeProject} />;
      case 'database_planner':
        return <DatabasePlannerScreen project={activeProject} />;
      case 'auth_planner':
        return <AuthPlannerScreen project={activeProject} />;
      case 'uiux_planner':
        return <UIUXPlannerScreen project={activeProject} />;
      case 'learn':
        return <AcademyScreen onNavigate={navigateTo} activeProject={activeProject} />;
      case 'courses':
        return <AcademyScreen onNavigate={navigateTo} activeProject={activeProject} />;
      case 'practice':
        return <PracticeScreen onNavigate={navigateTo} />;
      case 'code_editor':
        return <PracticeScreen onNavigate={navigateTo} />;
      case 'projects':
        return <ProjectsScreen projects={userProjects} activeProject={activeProject} onSelectProject={handleSelectProject} onUpdateProject={handleUpdateActiveProject} onDeleteProject={handleDeleteProject} onNavigate={navigateTo} />;
      case 'skills':
        return <SkillGalaxyScreen projects={userProjects} activeProject={activeProject} onNavigate={navigateTo} />;
      case 'profile':
        return <ProfileScreen projects={userProjects} activeProject={activeProject} onNavigate={navigateTo} />;
      case 'achievements':
        return <AchievementsScreen projects={userProjects} />;
      case 'analytics':
        return <AnalyticsScreen projects={userProjects} />;
      case 'settings':
        return <SettingsScreen />;
      case 'ai_tools':
        return <AIToolsAdvisorScreen project={activeProject} />;
      case 'ai_copilot':
        return <AICopilotScreen project={activeProject} onNavigate={navigateTo} onUpdateProject={handleUpdateActiveProject} />;
      case 'ai_lab':
        return <AIInnovationLabScreen project={activeProject} />;
      case 'prompt_generator':
        return <PromptGeneratorScreen project={activeProject} />;
      case 'build_guide':
        return <BuildGuideScreen project={activeProject} onNavigate={navigateTo} />;
      case 'roadmap':
        return (
          <RoadmapScreen
            project={activeProject}
            onUpdateProject={handleUpdateActiveProject}
          />
        );
      case 'security':
        return <SecurityScreen project={activeProject} />;
      case 'testing':
        return <TestingScreen project={activeProject} />;
      case 'deployment':
        return <DeploymentScreen project={activeProject} />;
      case 'repository_health':
        return <RepositoryHealthScreen project={activeProject} onNavigate={navigateTo} />;
      case 'project_doctor':
        return <ProjectDoctorScreen project={activeProject} onNavigate={navigateTo} />;
      case 'error_center':
        return <ErrorCenterScreen project={activeProject} onNavigate={navigateTo} />;
      case 'feature_builder':
        return <FeatureBuilderScreen project={activeProject} onUpdateProject={handleUpdateActiveProject} onNavigate={navigateTo} />;
      case 'vibe_workspace':
        return <VibeWorkspaceScreen project={activeProject} />;
      case 'notifications':
        return <NotificationsScreen onNavigate={navigateTo} />;
      case 'whats_new':
        return <WhatsNewScreen onNavigate={navigateTo} />;
      default:
        return <DashboardScreen project={activeProject} onNavigate={navigateTo} />;
    }
  };

  const isStandaloneScreen = currentScreen === 'landing' || currentScreen === 'login' || currentScreen === 'create_project';

  return (
    <div className="spatial-app min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {currentScreen !== 'landing' && <SpatialBackground />}
      {/* The landing page owns its floating public navigation. Workspace screens keep the existing Header unchanged. */}
      {currentScreen !== 'landing' && (
        <Header
          currentScreen={currentScreen}
          onNavigate={navigateTo}
          activeProject={activeProject}
          allProjects={allProjects}
          onSelectProject={handleSelectProject}
          onOpenExport={() => setIsExportOpen(true)}
          onToggleSidebarMobile={() => setIsSidebarMobileOpen((prev) => !prev)}
        />
      )}

      {/* Main Workspace */}
      {isStandaloneScreen ? (
        <main className="flex-1 w-full">
          {currentScreen !== 'landing' && (
            <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 md:px-10 pt-4">
              <PageNavigationBar
                currentScreen={currentScreen}
                canGoBack={navigationHistory.length > 0}
                onBack={goBack}
                onNavigate={navigateTo}
              />
            </div>
          )}
          <WorkspaceErrorBoundary key={`${currentScreen}:${activeProject.id}`} onNavigate={navigateTo}>
            <Suspense fallback={<ScreenLoader />}>{renderActiveScreen()}</Suspense>
          </WorkspaceErrorBoundary>
        </main>
      ) : (
        <div className="flex-1 flex flex-col md:flex-row w-full max-w-[1600px] mx-auto">
          {/* Dashboard Sidebar */}
          <Sidebar
            currentScreen={currentScreen}
            onNavigate={navigateTo}
            activeProject={activeProject}
            isOpenMobile={isSidebarMobileOpen}
            onCloseMobile={() => setIsSidebarMobileOpen(false)}
          />

          {/* Sub-planner Viewport */}
          <main data-workspace-scroll className="flex-1 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 overflow-y-auto">
            <PageNavigationBar currentScreen={currentScreen} canGoBack={navigationHistory.length > 0} onBack={goBack} onNavigate={navigateTo} />
            <WorkspaceErrorBoundary key={`${currentScreen}:${activeProject.id}`} onNavigate={navigateTo}>
              <Suspense fallback={<ScreenLoader />}>{renderActiveScreen()}</Suspense>
            </WorkspaceErrorBoundary>
          </main>
        </div>
      )}

      {user && <MobileBottomNav currentScreen={currentScreen} onNavigate={navigateTo} />}
      {user && hasActiveProject && !isStandaloneScreen && <CopilotDock project={activeProject} currentScreen={currentScreen} onNavigate={navigateTo} />}

      {/* Export Modal */}
      {hasActiveProject && <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        project={activeProject}
      />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
