import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Hammer, Layers, LayoutDashboard, ListChecks, Pin, PinOff, Plug, Rocket, Settings, WandSparkles, X } from 'lucide-react';
import { storage } from '../utils/browserStorage';
import { useAuth } from '../firebase/authContext';
import { useModalFocus } from '../hooks/useModalFocus';
import { screenLabels, type CanonicalScreenId } from '../navigation/screenRegistry';
import { workspaceModules } from '../navigation/workspaceNavigation';
import type { ScreenId } from '../types/blueprint';
import { DevMentorLogoIcon } from './brand/DevMentorLogo';

interface SidebarProps {
  currentScreen: CanonicalScreenId;
  onNavigate: (screen: ScreenId) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const moduleIcons = {
  dashboard: LayoutDashboard,
  build_guide: Hammer,
  architecture_spec: Layers,
  ai_copilot: DevMentorLogoIcon,
  testing: ListChecks,
  deployment: Rocket,
};

export function Sidebar({ currentScreen, onNavigate, isOpenMobile, onCloseMobile }: SidebarProps) {
  const { user } = useAuth();
  const pinKey = `heytavo_pins:${user?.uid ?? 'guest'}`;
  const [pins, setPins] = useState<CanonicalScreenId[]>(() => {
    const saved = storage.getItem(pinKey);
    if (saved === null) return ['prompt_generator', 'feature_builder', 'testing'];
    return saved.split(',').filter((id): id is CanonicalScreenId => Object.hasOwn(screenLabels, id));
  });
  const pinned = pins.includes(currentScreen);
  const togglePin = () => {
    const next = pinned ? pins.filter(id => id !== currentScreen) : [...pins, currentScreen];
    setPins(next);
    storage.setItem(pinKey, next.join(','));
  };
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onCloseMobile);
  closeRef.current = onCloseMobile;
  const closeDrawer = useCallback(() => closeRef.current(), []);
  const [expanded, setExpanded] = useState<Partial<Record<CanonicalScreenId, boolean>>>({});
  const currentModule = workspaceModules.find(({ id, screens }) => id === currentScreen || (screens as readonly CanonicalScreenId[]).includes(currentScreen))?.id;
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 1023px)').matches);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const update = () => {
      setMobile(media.matches);
      if (!media.matches) closeDrawer();
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [closeDrawer]);

  useModalFocus(asideRef, mobile && isOpenMobile, closeDrawer);

  const navigate = (screen: ScreenId) => {
    onNavigate(screen);
    if (isOpenMobile) closeDrawer();
  };
  const drawerOpen = mobile && isOpenMobile;
  useEffect(() => {
    if (currentModule) setExpanded((previous) => ({ ...previous, [currentModule]: undefined }));
  }, [currentModule]);

  return (
    <>
      {drawerOpen && <div onClick={closeDrawer} className="fixed inset-0 z-40 bg-black/60 lg:hidden" aria-hidden="true" />}
      <aside
        ref={asideRef}
        id="workspace-navigation"
        role={drawerOpen ? 'dialog' : undefined}
        aria-modal={drawerOpen || undefined}
        aria-label="HeyTavo workspace navigation"
        inert={mobile && !drawerOpen || undefined}
        tabIndex={-1}
        className={`workspace-rail fixed inset-y-0 left-0 z-50 overflow-y-auto transition-transform motion-reduce:transition-none lg:sticky lg:top-[var(--app-bar-height)] lg:z-10 lg:h-[calc(100dvh-var(--app-bar-height))] lg:shrink-0 lg:translate-x-0 ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="mb-3 flex items-center justify-between px-1 lg:hidden">
          <span className="text-sm font-semibold">Workspace menu</span>
          <button onClick={closeDrawer} className="rail-close" aria-label="Close sidebar">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Workspace sections">
          <div className="rail-caption">Workspace</div>
          {workspaceModules.map(({ id, label, screens }) => {
            const Icon = moduleIcons[id];
            const hasChildren = screens.length > 0;
            const open = expanded[id] ?? currentModule === id;
            return (
              <div className="rail-group" key={id}>
                <div className="rail-row" data-current={currentModule === id}>
                  <button data-screen-link={id} onClick={() => {
                    if (hasChildren) setExpanded((previous) => ({ ...previous, [id]: undefined }));
                    navigate(id);
                  }} aria-current={currentScreen === id ? 'page' : undefined} className="rail-link">
                    <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                    {label}
                  </button>
                  {hasChildren && (
                    <button type="button" className="rail-toggle" aria-label={`${label} pages`}
                      aria-expanded={open} aria-controls={`workspace-module-${id}`}
                      onClick={() => setExpanded((previous) => ({ ...previous, [id]: !open }))}
                    >
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {hasChildren && (
                  <ul id={`workspace-module-${id}`} className="rail-children" hidden={!open}>
                    {screens.map((screen) => (
                      <li key={screen}>
                        <button data-screen-link={screen} onClick={() => navigate(screen)} aria-current={currentScreen === screen ? 'page' : undefined} className="rail-link">
                          {screen === 'project_overview' ? 'My workflow' : screenLabels[screen]}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <div className="rail-divider">
            <div className="rail-caption">Pinned
              <button onClick={togglePin} className="rail-pin" aria-label={`${pinned ? 'Unpin' : 'Pin'} ${screenLabels[currentScreen]}`} title={`${pinned ? 'Unpin' : 'Pin'} ${screenLabels[currentScreen]}`}>
                {pinned ? <PinOff size={14} /> : <Pin size={14} />}
                {pinned ? 'Unpin page' : 'Pin page'}
              </button>
            </div>
            {pins.map(id => <button key={id} className="rail-link pin-link" onClick={() => navigate(id)} aria-current={currentScreen === id ? 'page' : undefined} aria-label={`Shortcut to ${screenLabels[id]}`}>
              <span aria-hidden="true" />{screenLabels[id]}
            </button>)}
            {!pins.length && <p className="px-3 text-xs text-ui-muted">Pin a page to keep it here.</p>}
          </div>
          <div className="rail-divider">
            <div className="rail-row" data-current={currentScreen === 'models'}>
              <button data-screen-link="models" onClick={() => navigate('models')} aria-current={currentScreen === 'models' ? 'page' : undefined} className="rail-link">
                <Plug className="size-[18px]" aria-hidden="true" /> Models
              </button>
            </div>
            <div className="rail-row" data-current={currentScreen === 'settings'}>
              <button data-screen-link="settings" onClick={() => navigate('settings')} aria-current={currentScreen === 'settings' ? 'page' : undefined} className="rail-link">
                <Settings className="size-[18px]" aria-hidden="true" /> Settings
              </button>
            </div>
          </div>
        </nav>
        <button className="rail-release" onClick={() => navigate('whats_new')}>
          <WandSparkles size={16} /> What’s new <ChevronRight size={14} />
        </button>
      </aside>
    </>
  );
}
