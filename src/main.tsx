import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { screenRegistry } from './navigation/screenRegistry';
import { useScreenNavigation } from './navigation/useScreenNavigation';
import { ScreenLoader, WorkspaceErrorBoundary } from './components/navigation/ScreenBoundary';
import { storage } from './utils/browserStorage';
import './index.css';

const Workspace = lazy(() => import('./App'));
const LandingScreen = screenRegistry.landing.component;

function Entry() {
  const navigation = useScreenNavigation();
  const { currentScreen, setCurrentScreen } = navigation;
  // The public tour needs neither Firebase nor a user's project data. Once the
  // workspace opens, keep its auth provider and in-memory state across Back.
  const [opened, setOpened] = useState(currentScreen !== 'landing');
  const publicEntry = !opened && currentScreen === 'landing';
  useEffect(() => {
    if (currentScreen !== 'landing') setOpened(true);
  }, [currentScreen]);

  useEffect(() => {
    const root = document.documentElement;
    const colorScheme = window.matchMedia('(prefers-color-scheme: light)');
    const updateTheme = () => {
      const theme = storage.getItem('devmentor_theme') || 'dark';
      root.dataset.devmentorTheme = theme === 'system' ? (colorScheme.matches ? 'light' : 'dark') : theme;
    };
    updateTheme();
    colorScheme.addEventListener('change', updateTheme);
    root.dataset.devmentorAccent = storage.getItem('devmentor_accent') || 'violet';
    root.dataset.devmentorCompactNav = storage.getItem('devmentor_compact_navigation') || 'off';
    root.dataset.devmentorDensity = storage.getItem('devmentor_density') || 'comfortable';
    root.classList.toggle('manual-reduced-motion', storage.getItem('devmentor_spatial_motion') === 'off');
    const fontScale = storage.getItem('devmentor_font_scale') || 'medium';
    root.style.fontSize = fontScale === 'small' ? '14px' : fontScale === 'large' ? '18px' : '16px';
    return () => colorScheme.removeEventListener('change', updateTheme);
  }, []);

  return (
    <WorkspaceErrorBoundary
      key={publicEntry ? 'tour' : 'app'}
      screen={currentScreen}
      // React caches rejected lazy imports. A fresh document can load a new bundle.
      onNavigate={screen => window.location.assign(`?screen=${encodeURIComponent(screen)}`)}
    >
      <Suspense fallback={<ScreenLoader />}>
        {publicEntry ? (
          <div className="spatial-app flex flex-col font-sans">
            <main id="main-content" tabIndex={-1} data-screen="landing" className="flex-1 w-full">
              <LandingScreen onNavigate={setCurrentScreen} />
            </main>
          </div>
        ) : <Workspace navigation={navigation} />}
      </Suspense>
    </WorkspaceErrorBoundary>
  );
}

createRoot(document.getElementById('root')!).render(<Entry />);
