import { parkDiscovery } from './components/discovery/discoveryStorage';
import { ClientJourney } from './components/playbook/ClientJourney';
import type {ImplementationArea} from './project/implementationGuide';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useState, useEffect, useRef } from 'react';
import { Project, ScreenId } from './types/blueprint';
import { EMPTY_PROJECT, isRealProject } from './data/emptyProject';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ExportModal } from './components/ExportModal';
import { AuthProvider, useAuth } from './firebase/authContext';
import { deleteProjectForUser, getUserProjects, recordRoadmapProgress, updateProjectWithBlueprint } from './firebase/firestoreService';
import { DevMentorLogo } from './components/brand/DevMentorLogo';
import { PageNavigationBar } from './components/navigation/NavigationChrome';
import { ProjectOnboardingGuide } from './components/onboarding/ProjectOnboardingGuide';
import { hydrateActivitiesFromFirestore, recordActivity, recordErrorActivity } from './utils/activityStore';
import { hydrateProjectWorkspaceState } from './firebase/projectWorkspaceStateService';
import { hydrateRepositoryScan } from './firebase/repositoryScanService';

import { screenRegistry, screenLabels, resolveScreenId } from './navigation/screenRegistry';
import { useScreenNavigation } from './navigation/useScreenNavigation';
import { storage, session } from './utils/browserStorage';
import { normalizeProjects } from './utils/normalizeProject';
import { clearDeletedProjectCache, deletedProjectIds } from './utils/projectCache';
import { userFacingError } from './utils/userFacingError';
const ImplementationGuide = React.lazy(() => import('./components/playbook/ImplementationGuide').then(module => ({default:module.ImplementationGuide})));
const LandingScreen = screenRegistry.landing.component;
const LoginScreen = screenRegistry.login.component;
const CreateProjectScreen = screenRegistry.create_project.component;
const DashboardScreen = screenRegistry.dashboard.component;
const ProductDashboard = screenRegistry.project_overview.component;
const ArchitectureSpecScreen = screenRegistry.architecture_spec.component;
const SpecificationScreen = screenRegistry.specification.component;
const PagesPlannerScreen = screenRegistry.pages_planner.component;
const FrontendPlannerScreen = screenRegistry.frontend_planner.component;
const BackendPlannerScreen = screenRegistry.backend_planner.component;
const DatabasePlannerScreen = screenRegistry.database_planner.component;
const AuthPlannerScreen = screenRegistry.auth_planner.component;
const UIUXPlannerScreen = screenRegistry.uiux_planner.component;
const ProjectsScreen = screenRegistry.projects.component;
const ProfileScreen = screenRegistry.profile.component;
const SettingsScreen = screenRegistry.settings.component;
const ModelsWorkspace = screenRegistry.models.component;
const ProjectTools = screenRegistry.ai_tools.component;
const AICopilotScreen = screenRegistry.ai_copilot.component;
const AIInnovationLabScreen = screenRegistry.ai_lab.component;
const PromptGeneratorScreen = screenRegistry.prompt_generator.component;
const BuildGuideScreen = screenRegistry.build_guide.component;
const RoadmapScreen = screenRegistry.roadmap.component;
const SecurityScreen = screenRegistry.security.component;
const TestingScreen = screenRegistry.testing.component;
const MaintenanceScreen = screenRegistry.maintenance.component;
const DeploymentScreen = screenRegistry.deployment.component;
const RepositoryHealthScreen = screenRegistry.repository_health.component;
const ProjectDoctorScreen = screenRegistry.project_doctor.component;
const ErrorCenterScreen = screenRegistry.error_center.component;
const FeatureBuilderScreen = screenRegistry.feature_builder.component;
const VibeWorkspaceScreen = screenRegistry.vibe_workspace.component;
const NotificationsScreen = screenRegistry.notifications.component;
const WhatsNewScreen = screenRegistry.whats_new.component;
const PrivacyPolicyScreen = screenRegistry.privacy.component;
const TermsOfServiceScreen = screenRegistry.terms.component;

function ScreenLoader() {
  return (
    <div className="min-h-[240px] flex flex-col items-center justify-center gap-3 text-ui-muted" role="status" aria-live="polite">
      <DevMentorLogo variant="icon" size="md" animated className="dm-logo-loading" decorative />
      <span className="text-sm">Loading your HeyTavo workspace…</span>
    </div>
  );
}

class WorkspaceErrorBoundary extends React.Component<
  { children: React.ReactNode; onNavigate: (screen: ScreenId) => void; screen: ScreenId; userId?: string; projectId?: string },
  { hasError: boolean; errorMessage: string }
> {
  state = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error?.message || 'Unknown workspace error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('HeyTavo workspace screen crashed:', error, info);
    try {
      storage.setItem('devmentor_last_screen_error', JSON.stringify({
        message: error.message,
        screen: this.props.screen, userId: this.props.userId, projectId: this.props.projectId,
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
    const section = screenLabels[this.props.screen];
    const isModuleLoadFailure = /dynamically imported module|module script|failed to fetch/i.test(this.state.errorMessage);
    return (
      <div className="max-w-2xl mx-auto my-10 p-6 rounded-xl border border-ui-danger/25 bg-ui-danger-tint text-center space-y-4">
        <div className="text-sm font-semibold text-ui-danger">
          {isModuleLoadFailure ? `${section} could not finish loading.` : `${section} hit an unexpected error.`}
        </div>
        <p className="text-xs text-ui-body">
          {isModuleLoadFailure
            ? 'HeyTavo will keep your project intact. Reload this section after the network or development server reconnects.'
            : 'Your project is still available. Return to Dashboard and open another section while HeyTavo keeps the rest of the app running.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-md bg-ui-solid hover:bg-ui-solid-hover text-xs font-semibold text-ui-on-solid">Reload Screen</button>
          <button onClick={() => this.props.onNavigate('dashboard')} className="px-4 py-2 rounded-md bg-ui-solid hover:bg-ui-solid-hover text-xs font-semibold text-ui-on-solid">Dashboard</button>
          <button onClick={() => this.props.onNavigate('landing')} className="px-4 py-2 rounded-md border border-ui-line bg-ui-panel text-xs font-semibold text-ui-body">Home</button>
        </div>
      </div>
    );
  }
}

const ProjectRequiredState: React.FC<{ screen: ScreenId; onNavigate: (screen: ScreenId) => void }> = ({ screen, onNavigate }) => (
  <section className="max-w-3xl mx-auto rounded-[30px] border border-ui-accent/25 bg-violet-500/[.035] p-8 text-center">
    <div className="text-[10px] uppercase tracking-[.24em] text-ui-accent">{screenLabels[screen]}</div>
    <h1 className="text-2xl font-bold text-ui-ink mt-3">Select a project for {screenLabels[screen]}.</h1>
    <p className="text-xs text-ui-muted mt-3 leading-6">Open an existing workspace or create a project to get started.</p>
    <div className="flex flex-wrap justify-center gap-2 mt-6">
      <button onClick={() => onNavigate('create_project')} className="px-4 py-2.5 rounded-xl bg-ui-solid text-xs font-semibold text-ui-on-solid">Create Project</button>
      <button onClick={() => onNavigate('projects')} className="px-4 py-2.5 rounded-xl border border-ui-line text-xs text-ui-body">Open Workspaces</button>
    </div>
  </section>
);

const localProjectsKey = (userId: string) => `devmentor_local_projects:${userId}`;

function readLocalProjects(userId: string): Project[] {
  try {
    const value = JSON.parse(storage.getItem(localProjectsKey(userId)) || '[]');
    return normalizeProjects(value, userId).filter((project) => !deletedProjectIds(userId).includes(project.id));
  } catch {
    return [];
  }
}

function saveLocalProjects(userId: string, projects: Project[]) {
  try {
    const owned = projects.filter((project) => !deletedProjectIds(userId).includes(project.id)).slice(0, 25);
    storage.setItem(localProjectsKey(userId), JSON.stringify(owned));
  } catch {
    // Local recovery cache is best-effort only.
  }
}

function AppContent() {
  const { user, loading: authLoading, signOut } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    const theme = storage.getItem('devmentor_theme') || 'dark';
    const resolvedTheme = theme === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : theme;
    root.dataset.devmentorTheme = resolvedTheme;
    root.dataset.devmentorAccent = storage.getItem('devmentor_accent') || 'blue';
    root.dataset.devmentorCompactNav = storage.getItem('devmentor_compact_navigation') || 'off';
    root.dataset.devmentorDensity = storage.getItem('devmentor_density') || 'comfortable';
    root.classList.toggle('manual-reduced-motion', storage.getItem('devmentor_spatial_motion') === 'off');
    const fontScale = storage.getItem('devmentor_font_scale') || 'medium';
    root.style.fontSize = fontScale === 'small' ? '14px' : fontScale === 'large' ? '18px' : '16px';
  }, []);

  const { currentScreen, setCurrentScreen, canGoBack, goBack: navigateBack } = useScreenNavigation();
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [projectsLoadedForUser, setProjectsLoadedForUser] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(() => storage.getItem('heytavo_sidebar') === 'hidden');
  const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);
  const [redirectNotice, setRedirectNotice] = useState<string | undefined>(undefined);
  const [projectsOwner, setProjectsOwner] = useState<string | null>(null);
  const [projectLoadError, setProjectLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const accountRef = useRef(user?.uid);
  accountRef.current = user?.uid;

  useEffect(() => {
    if (!user?.uid) return;
    hydrateActivitiesFromFirestore(user.uid).catch((error) => console.warn('Activity hydration failed:', error));
  }, [user?.uid]);

  // Sync projects from Cloud Firestore when the authenticated account changes.
  // Reset immediately so a shared browser never flashes the previous account's project data.
  useEffect(() => {
    let isMounted = true;
    storage.removeItem('devmentor_active_project_id');
    setAllProjects([]);
    setActiveProjectId('');
    setProjectsLoadedForUser(false);
    setProjectLoadError('');

    async function loadUserProjects() {
      if (!user?.uid) {
        if (isMounted) { setProjectsOwner(null); setProjectsLoadedForUser(true); }
        return;
      }

      const activeProjectStorageKey = `devmentor_active_project_id:${user.uid}`;
      const cachedProjects = readLocalProjects(user.uid).map((project) => ({ ...project, ownerId: project.ownerId || user.uid }));
      try {
        const firestoreProjects = await getUserProjects(user.uid);
        if (!isMounted) return;

        // Firestore is canonical whenever it can be reached. Local project data is
        // only a recovery cache and must never resurrect a deleted/unsaved project.
        const canonicalProjects = normalizeProjects(firestoreProjects, user.uid).filter((project) => !deletedProjectIds(user.uid).includes(project.id));

        if (canonicalProjects.length > 0) {
          setAllProjects(canonicalProjects);
          saveLocalProjects(user.uid, canonicalProjects);
          const savedActiveId = storage.getItem(activeProjectStorageKey);
          const found = canonicalProjects.find((project) => project.id === savedActiveId);
          const selected = found || canonicalProjects.find((project) => !project.archived) || canonicalProjects[0];
          setActiveProjectId(selected.id);
          storage.setItem(activeProjectStorageKey, selected.id);
        } else {
          saveLocalProjects(user.uid, []);
          storage.removeItem(activeProjectStorageKey);
          setAllProjects([]);
          setActiveProjectId('');
        }
      } catch (err) {
        console.warn('Failed to load user projects from Firestore:', err);
        if (!isMounted) return;
        recordErrorActivity(user.uid, `Project loading failed: ${err instanceof Error ? err.message : String(err)}`, 'projects');
        setProjectLoadError(`${userFacingError(err, 'Cloud projects could not be loaded. Please retry.')} Any cached projects remain available on this device.`);
        if (cachedProjects.length > 0) {
          setAllProjects(cachedProjects);
          const savedActiveId = storage.getItem(activeProjectStorageKey);
          const selected = cachedProjects.find((project) => project.id === savedActiveId) || cachedProjects[0];
          setActiveProjectId(selected.id);
        } else {
          setAllProjects([]);
          setActiveProjectId('');
        }
      } finally {
        if (isMounted) { setProjectsOwner(user.uid); setProjectsLoadedForUser(true); }
      }
    }

    loadUserProjects();
    return () => { isMounted = false; };
  }, [user?.uid, loadAttempt]);

  // Other tabs must drop confirmed deletions too, including offline recovery caches.
  useEffect(() => {
    if (!user?.uid) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== `devmentor_deleted_projects:${user.uid}`) return;
      const deleted = deletedProjectIds(user.uid);
      setAllProjects((rows) => rows.filter((row) => !deleted.includes(row.id)));
      setActiveProjectId((id) => deleted.includes(id) ? '' : id);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [user?.uid]);

  // Resolve authentication before mounting private screens. Keep the requested URL
  // in session storage so a deep link survives sign-in without a race with LoginScreen.
  useEffect(() => {
    if (authLoading) return;
    if (!user && (!screenRegistry[currentScreen].public || (currentScreen === 'create_project' && new URLSearchParams(location.search).has('project')))) {
      session.setItem('devmentor_post_login_screen', currentScreen);
      setRedirectNotice('Please sign in with Google to access this HeyTavo section.');
      setCurrentScreen('login', true);
    } else if (user && currentScreen === 'login') {
      const pending = resolveScreenId(session.getItem('devmentor_post_login_screen'));
      session.removeItem('devmentor_post_login_screen');
      setCurrentScreen(pending && pending !== 'login' && pending !== 'landing' ? pending : 'dashboard', true);
    }
  }, [user, currentScreen, authLoading, setCurrentScreen]);

  // Missing project data stays genuinely empty. We never inject a bundled demo
  // project or synthesize unsaved architecture merely to keep a screen populated.
  const ownedProjects = user?.uid ? allProjects.filter((project) => project.ownerId === user.uid) : [];
  const requestedProjectId = new URLSearchParams(location.search).get('project');
  const requiresScopedProject = (screenRegistry[currentScreen].requiresProject || currentScreen === 'create_project') && Boolean(requestedProjectId);
  const requestedProject = ownedProjects.find((project) => project.id === requestedProjectId);
  const activeProject = (requiresScopedProject ? requestedProject : ownedProjects.find((project) => project.id === activeProjectId)
    || ownedProjects.find((project) => !project.archived) || ownedProjects[0]) || EMPTY_PROJECT;
  const hasActiveProject = isRealProject(activeProject);
  const linkedProjectId = requiresScopedProject ? requestedProject?.id : undefined;

  useEffect(() => {
    if (!user?.uid || !linkedProjectId) return;
    setActiveProjectId(linkedProjectId);
    storage.setItem(`devmentor_active_project_id:${user.uid}`, linkedProjectId);
  }, [user?.uid, linkedProjectId]);

  useEffect(() => {
    if (!user?.uid || !hasActiveProject) return;
    Promise.all([
      hydrateProjectWorkspaceState(user.uid, activeProject.id),
      hydrateRepositoryScan(user.uid, activeProject.id),
    ]).catch((error) => console.warn('Project evidence hydration failed:', error));
  }, [user?.uid, activeProject.id, hasActiveProject]);

  useEffect(() => {
    if (!user?.uid) return;
    const onError = (event: ErrorEvent) => recordErrorActivity(user.uid, event.message || 'Uncaught browser error', currentScreen, hasActiveProject ? activeProject.id : undefined);
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason instanceof Error ? event.reason.message : String(event.reason || 'Unhandled promise rejection');
      recordErrorActivity(user.uid, reason, currentScreen, hasActiveProject ? activeProject.id : undefined);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [user?.uid, currentScreen, activeProject.id]);

  const userProjects = ownedProjects;

  const handleSelectProject = (proj: Project) => {
    if (!userProjects.some((item) => item.id === proj.id)) return;
    setActiveProjectId(proj.id);
    const url = new URL(location.href);
    if (url.searchParams.has('project')) {
      url.searchParams.set('project', proj.id);
      url.searchParams.delete('item');
      history.replaceState(history.state, '', url);
    }
    if (user?.uid) storage.setItem(`devmentor_active_project_id:${user.uid}`, proj.id);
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
      storage.setItem(`devmentor_active_project_id:${user.uid}`, ownedProject.id);
      recordActivity(user.uid, { type:'project', title:'Project created', detail:`Created ${ownedProject.title}.`, projectId:ownedProject.id, screen:'dashboard', severity:'success' });
    }
  };

  const handleUpdateActiveProject = async (updated: Project) => {
    if (!user?.uid || !isRealProject(updated)) return;
    const owned = { ...updated, ownerId: user.uid, updatedAt: new Date().toISOString() };
    try {
      await updateProjectWithBlueprint(user.uid, owned);
    } catch (error: any) {
      console.error('Project update could not be persisted:', error);
      recordErrorActivity(user.uid, `Project update failed: ${error?.message || error}`, currentScreen, owned.id);
      throw error;
    }

    if (accountRef.current !== user.uid) return;
    setAllProjects((prev) => {
      const next = prev.map((p) => (p.id === owned.id ? owned : p));
      saveLocalProjects(user.uid, next);
      return next;
    });

    // The blueprint is canonical; maintain progress documents only for changed tasks.
    const previous = userProjects.find((project) => project.id === owned.id);
    const oldTasks = new Map(previous?.blueprint.roadmap.flatMap((phase) => phase.tasks.map((task) => [task.id, task.completed] as const)));
    owned.blueprint.roadmap.flatMap((phase) => phase.tasks).filter((task) => oldTasks.get(task.id) !== task.completed).forEach((task) => {
      void recordRoadmapProgress(user.uid, owned.id, task.id, task.completed).catch((error) => console.warn('Roadmap progress mirror failed:', error));
    });
  };

  const handleDeleteProject = async (project: Project) => {
    if (!user?.uid || !isRealProject(project)) return;
    await deleteProjectForUser(user.uid, project.id);
    clearDeletedProjectCache(user.uid, project.id);
    if (accountRef.current !== user.uid) return;
    const remaining = userProjects.filter((item) => item.id !== project.id);
    setAllProjects((prev) => {
      const next = prev.filter((item) => item.id !== project.id);
      saveLocalProjects(user.uid, next);
      return next;
    });
    if (activeProject.id === project.id) {
      const replacement = remaining.find((item) => !item.archived) || remaining[0];
      setActiveProjectId(replacement?.id || '');
      if (replacement) storage.setItem(`devmentor_active_project_id:${user.uid}`, replacement.id);
      else storage.removeItem(`devmentor_active_project_id:${user.uid}`);
    }
    recordActivity(user.uid, { type:'project', title:'Project deleted', detail:`Deleted ${project.title}.`, screen:'projects', severity:'info' });
  };

  const [newDraft, changeDraft] = useState(0);
  const navigateTo = (screen: ScreenId) => {
    const target = resolveScreenId(screen);
    if (!target) return;
    if (target === 'create_project') {
      if (!parkDiscovery(user?.uid)) {
        window.alert('Could not save the current draft. Check browser storage before starting another project.');
        return;
      }
      if (currentScreen === target) {
        const url = new URL(location.href);
        url.searchParams.delete('project');
        history.replaceState(history.state, '', url);
      }
      changeDraft(n => n + 1);
    }
    if (!user && target === 'login' && currentScreen === 'create_project') {
      // Public discovery can begin before sign-in. Explicit sign-in hands this
      // tab's guest draft to the authenticated account, then restores the route.
      session.setItem('devmentor_discovery:sign-in-handoff', '1');
      session.setItem('devmentor_post_login_screen', 'create_project');
    }
    if (!user && !screenRegistry[target].public) {
      session.setItem('devmentor_post_login_screen', target);
      setRedirectNotice('Please sign in with Google to access this section.');
      setCurrentScreen('login');
      return;
    }
    setRedirectNotice(undefined);
    setIsSidebarMobileOpen(false);
    setCurrentScreen(target);
  };

  const goBack = () => navigateBack('landing');

  // Keep protected workspaces behind authentication loading, but never block the public landing page.
  // The landing navigation updates automatically if/when Firebase resolves an existing session.
  if ((authLoading && !['landing', 'create_project', 'privacy', 'terms'].includes(currentScreen)) || (!user && !screenRegistry[currentScreen].public)) {
    return (
      <div className="min-h-screen bg-ui-panel flex flex-col items-center justify-center text-ui-ink p-4" role="status" aria-live="polite">
        <DevMentorLogo variant="icon" size="lg" animated className="dm-logo-loading mb-4" />
        <div className="text-sm font-medium text-ui-body">Authenticating HeyTavo session…</div>
      </div>
    );
  }

  if (user && (!projectsLoadedForUser || projectsOwner !== user.uid) && (!['landing', 'login', 'create_project', 'privacy', 'terms'].includes(currentScreen) || requiresScopedProject)) {
    return (
      <div className="min-h-screen bg-ui-panel flex flex-col items-center justify-center text-ui-ink p-4" role="status" aria-live="polite">
        <DevMentorLogo variant="icon" size="lg" animated className="dm-logo-loading mb-4" />
        <div className="text-sm font-medium text-ui-body">Loading your HeyTavo workspace…</div>
      </div>
    );
  }

  const implementation = (area: ImplementationArea, workspace: React.ReactNode) =>
    <ImplementationGuide key={`${activeProject.id}:${area}`} project={activeProject} area={area} onNavigate={navigateTo} onUpdateProject={handleUpdateActiveProject}>{workspace}</ImplementationGuide>;
  const renderActiveScreen = () => {
    if (requiresScopedProject && authLoading) return <ScreenLoader />;
    if (requiresScopedProject && !requestedProject) {
      return <section role="alert" className="mx-auto max-w-xl space-y-3 rounded-xl p-5">
        <h1 className="text-xl font-semibold">Project unavailable</h1>
        <p>This link requires access to the saved project. Switch to the account that owns it or open one of your projects.</p>
        <button type="button" onClick={() => navigateTo('projects')}>Open my projects</button>
      </section>;
    }
    if (!hasActiveProject && screenRegistry[currentScreen].requiresProject) {
      return <ProjectRequiredState screen={currentScreen} onNavigate={navigateTo} />;
    }
    switch (currentScreen) {
      case 'landing':
        return (
          <LandingScreen onNavigate={navigateTo} />
        );
      case 'login':
        return (
          <LoginScreen redirectNotice={redirectNotice} />
        );
      case 'create_project':
        return (
          <CreateProjectScreen key={newDraft}
            onNavigate={navigateTo}
            savedProject={requiresScopedProject ? requestedProject : undefined}
            onUpdateProject={handleUpdateActiveProject}
            onProjectCreated={handleProjectCreated}
            onViewBlueprint={(project) => {
              const url = new URL(location.href);
              url.searchParams.set('project', project.id);
              history.replaceState(history.state, '', url);
              navigateTo('architecture_spec');
            }}
          />
        );
      case 'dashboard':
        return <DashboardScreen projects={userProjects} activeProject={activeProject} onSelectProject={handleSelectProject} onNavigate={navigateTo} />;
      case 'project_overview':
        return <ClientJourney page="overview" project={activeProject} onSave={handleUpdateActiveProject}><ProductDashboard project={activeProject} onNavigate={navigateTo} /></ClientJourney>;
      case 'architecture_spec':
        return <ClientJourney page="blueprint" project={activeProject} onSave={handleUpdateActiveProject}><ArchitectureSpecScreen project={activeProject} onNavigate={navigateTo} /></ClientJourney>;
      case 'specification':
        return <SpecificationScreen project={activeProject} />;
      case 'pages_planner':
        return <PagesPlannerScreen key={activeProject.id} project={activeProject} />;
      case 'frontend_planner':
        return implementation('frontend', <FrontendPlannerScreen project={activeProject} />);
      case 'backend_planner':
        return implementation('backend', <BackendPlannerScreen project={activeProject} />);
      case 'database_planner':
        return implementation('database', <DatabasePlannerScreen project={activeProject} />);
      case 'auth_planner':
        return implementation('authentication', <AuthPlannerScreen project={activeProject} />);
      case 'uiux_planner':
        return hasActiveProject ? implementation('uiux', <UIUXPlannerScreen project={activeProject} />) : <UIUXPlannerScreen project={activeProject} />;
      case 'projects':
        return <ProjectsScreen projects={userProjects} activeProject={activeProject} onSelectProject={handleSelectProject} onUpdateProject={handleUpdateActiveProject} onDeleteProject={handleDeleteProject} onNavigate={navigateTo} />;
      case 'profile':
        return <ProfileScreen projects={userProjects} activeProject={activeProject} onNavigate={navigateTo} />;
      case 'settings':
        return <SettingsScreen onNavigate={navigateTo} />;
      case 'models':
        return <ModelsWorkspace />;
      case 'ai_tools':
        return <ProjectTools project={activeProject} onUpdateProject={handleUpdateActiveProject} />;
      case 'ai_copilot':
        return <AICopilotScreen key={activeProject.id} project={activeProject} onSave={handleUpdateActiveProject} />;
      case 'ai_lab':
        return implementation('ai', <AIInnovationLabScreen project={activeProject} onNavigate={navigateTo} onUpdateProject={handleUpdateActiveProject} />);
      case 'prompt_generator':
        return <ClientJourney key={activeProject.id} page="prompt" project={activeProject} onSave={handleUpdateActiveProject}>
          <PromptGeneratorScreen project={activeProject} />
        </ClientJourney>;
      case 'build_guide':
        return <BuildGuideScreen project={activeProject} onNavigate={navigateTo} onUpdateProject={handleUpdateActiveProject} />;
      case 'roadmap':
        return (
          <ClientJourney page="roadmap" project={activeProject} onSave={handleUpdateActiveProject}>
            <RoadmapScreen project={activeProject} onUpdateProject={handleUpdateActiveProject} />
          </ClientJourney>
        );
      case 'security':
        return implementation('security', <SecurityScreen project={activeProject} onNavigate={navigateTo} />);
      case 'testing':
        return implementation('testing', <TestingScreen project={activeProject} onNavigate={navigateTo} />);
      case 'maintenance':
        return <MaintenanceScreen project={activeProject} onSave={handleUpdateActiveProject} />;
      case 'deployment':
        return implementation('deployment', <DeploymentScreen project={activeProject} />);
      case 'repository_health':
        return <RepositoryHealthScreen project={activeProject} onNavigate={navigateTo} />;
      case 'project_doctor':
        return <ProjectDoctorScreen project={activeProject} onNavigate={navigateTo} />;
      case 'error_center':
        return <ErrorCenterScreen project={activeProject} onNavigate={navigateTo} />;
      case 'feature_builder':
        return <FeatureBuilderScreen project={activeProject} onUpdateProject={handleUpdateActiveProject} onNavigate={navigateTo} />;
      case 'vibe_workspace':
        return <VibeWorkspaceScreen project={activeProject} save={handleUpdateActiveProject} />;
      case 'notifications':
        return <NotificationsScreen onNavigate={navigateTo} />;
      case 'whats_new':
        return <WhatsNewScreen onNavigate={navigateTo} />;
      case 'privacy':
        return <PrivacyPolicyScreen onNavigate={navigateTo} />;
      case 'terms':
        return <TermsOfServiceScreen onNavigate={navigateTo} />;
      default:
        { const unknown: never = currentScreen; throw new Error(`Unknown screen: ${unknown}`); }
    }
  };

  const screenStateKey = `${user?.uid || 'anonymous'}:${currentScreen}:${requestedProjectId || ''}:${screenRegistry[currentScreen].requiresProject || currentScreen === 'dashboard' || currentScreen === 'error_center' || currentScreen === 'uiux_planner' ? activeProject.id : ''}`;
  const isStandaloneScreen = screenRegistry[currentScreen].public;

  return (
    <div data-public-page={currentScreen === 'create_project' ? 'intake' : currentScreen === 'login' ? 'sign-in' : undefined} className="spatial-app flex flex-col font-sans">
      {/* The landing page owns its floating public navigation. */}
      {currentScreen !== 'landing' && (
        <Header key={`header:${user?.uid || 'anonymous'}:${activeProject.id}`}
          currentScreen={currentScreen}
          onNavigate={navigateTo}
          activeProject={activeProject}
          allProjects={userProjects}
          onSelectProject={handleSelectProject}
          onOpenExport={() => setIsExportOpen(true)}
          sidebarHidden={sidebarHidden}
          onToggleDesktop={() => {
            storage.setItem('heytavo_sidebar', sidebarHidden ? 'shown' : 'hidden');
            setSidebarHidden(!sidebarHidden);
          }}
          isSidebarOpen={isSidebarMobileOpen}
          onToggleSidebarMobile={() => setIsSidebarMobileOpen((prev) => !prev)}
        />
      )}

      {/* Main Workspace */}
      {isStandaloneScreen ? (
        <main
          data-screen={currentScreen}
          className={`flex-1 w-full ${currentScreen === 'login' ? 'mx-auto max-w-[85rem] px-4 pt-4 pb-6 sm:px-6 lg:px-10' : ''}`}
        >
          {currentScreen === 'login' && (
            <PageNavigationBar
              canGoBack={canGoBack}
              onBack={goBack}
              onHome={() => navigateTo('landing')}
            />
          )}
          <WorkspaceErrorBoundary key={screenStateKey} onNavigate={navigateTo} screen={currentScreen} userId={user?.uid} projectId={hasActiveProject ? activeProject.id : undefined}>
            <Suspense fallback={<ScreenLoader />}>{renderActiveScreen()}</Suspense>
          </WorkspaceErrorBoundary>
        </main>
      ) : (
        <div className="app-shell" data-focus={sidebarHidden}>
          {/* Dashboard Sidebar */}
          <Sidebar key={user?.uid}
            currentScreen={currentScreen}
            onNavigate={navigateTo}
            isOpenMobile={isSidebarMobileOpen}
            onCloseMobile={() => setIsSidebarMobileOpen(false)}
          />

          {/* Sub-planner Viewport */}
          <main data-screen={currentScreen} className="app-content">
            {projectLoadError && <div role="alert" className="mb-4 rounded-xl border border-ui-warning/25 p-3 text-xs text-ui-warning">{projectLoadError} <button onClick={() => setLoadAttempt((n) => n + 1)} className="underline">Retry loading projects</button> <button onClick={()=>void signOut()} className="ml-2 underline">Sign in again</button></div>}
            {hasActiveProject && activeProject.blueprintStatus === 'missing' && (currentScreen === 'dashboard' || screenRegistry[currentScreen].requiresProject) && <div role="alert" className="mb-4 rounded-xl border border-ui-warning/25 p-3 text-xs text-ui-warning">The saved blueprint for {activeProject.title} is unavailable. The project is still listed. Check cloud access or restore its blueprint. <button onClick={() => navigateTo('projects')} className="underline">Choose another project</button></div>}
            {user?.uid && hasActiveProject && <ProjectOnboardingGuide key={`${user.uid}:${activeProject.id}`} userId={user.uid} project={activeProject} currentScreen={currentScreen} onNavigate={navigateTo} />}
            <WorkspaceErrorBoundary key={screenStateKey} onNavigate={navigateTo} screen={currentScreen} userId={user?.uid} projectId={hasActiveProject ? activeProject.id : undefined}>
              <Suspense fallback={<ScreenLoader />}>{renderActiveScreen()}</Suspense>
            </WorkspaceErrorBoundary>
          </main>
        </div>
      )}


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
