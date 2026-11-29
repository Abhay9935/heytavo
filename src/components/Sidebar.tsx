import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderKanban, Layers, LayoutDashboard, MapPin, Rocket, Settings, X } from 'lucide-react';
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
  projects: FolderKanban,
  architecture_spec: Layers,
  ai_copilot: DevMentorLogoIcon,
  roadmap: MapPin,
  deployment: Rocket,
};

export function Sidebar({ currentScreen, onNavigate, isOpenMobile, onCloseMobile }: SidebarProps) {
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onCloseMobile);
  closeRef.current = onCloseMobile;
  const closeDrawer = useCallback(() => closeRef.current(), []);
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
  const itemClass = (active: boolean) =>
    `flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-cyan-400 ${active ? 'bg-violet-500/15 text-violet-100' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`;

  return (
    <>
      {drawerOpen && <div onClick={closeDrawer} className="fixed inset-0 z-40 bg-black/65 lg:hidden" aria-hidden="true" />}
      <aside
        ref={asideRef}
        id="workspace-navigation"
        role={drawerOpen ? 'dialog' : undefined}
        aria-modal={drawerOpen || undefined}
        aria-label="DevMentor workspace navigation"
        inert={mobile && !drawerOpen || undefined}
        tabIndex={-1}
        className={`fixed top-14 bottom-0 left-0 z-50 w-[min(18rem,88vw)] overflow-y-auto border-r border-white/8 bg-slate-950 p-3 transition-transform motion-reduce:transition-none lg:sticky lg:top-14 lg:z-10 lg:h-[calc(100dvh-3.5rem)] lg:w-56 lg:shrink-0 lg:translate-x-0 ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="mb-2 flex justify-end lg:hidden">
          <button onClick={closeDrawer} className="grid size-11 place-items-center rounded-lg border border-white/10 text-slate-300" aria-label="Close sidebar">
            <X className="size-4" />
          </button>
        </div>
        <nav aria-label="Workspace sections" className="space-y-1">
          {workspaceModules.map(({ id, screens }) => {
            const Icon = moduleIcons[id];
            const active = id === currentScreen || (screens as readonly CanonicalScreenId[]).includes(currentScreen);
            return (
              <div key={id}>
                <button data-screen-link={id} onClick={() => navigate(id)} aria-current={currentScreen === id ? 'page' : undefined} className={itemClass(active)}>
                  <Icon className="size-4 shrink-0" />
                  {screenLabels[id]}
                </button>
                {active && screens.length > 0 && (
                  <ul className="my-1 ml-5 space-y-0.5 border-l border-white/10 pl-2">
                    {screens.map((screen) => (
                      <li key={screen}>
                        <button data-screen-link={screen} onClick={() => navigate(screen)} aria-current={currentScreen === screen ? 'page' : undefined} className={itemClass(currentScreen === screen)}>
                          {screenLabels[screen]}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <div className="mt-3 border-t border-white/8 pt-3">
            <button data-screen-link="settings" onClick={() => navigate('settings')} aria-current={currentScreen === 'settings' ? 'page' : undefined} className={itemClass(currentScreen === 'settings')}>
              <Settings className="size-4" /> Settings
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
}
