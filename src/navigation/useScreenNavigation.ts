import { useCallback, useEffect, useState } from 'react';
import type { ScreenId } from '../types/blueprint';
import { resolveScreenId, type CanonicalScreenId } from './screenRegistry';
import { storage } from '../utils/browserStorage';

const depth = () => Number.isSafeInteger(history.state?.devmentorDepth) ? Math.max(0, history.state.devmentorDepth) : 0;
// Legal pages live at clean shareable URLs (/privacy, /terms); every other
// screen keeps the existing ?screen=... form at the root path.
const legalPaths: Partial<Record<CanonicalScreenId, string>> = { privacy: '/privacy', terms: '/terms' };
const screenFromPath = (): CanonicalScreenId | null => {
  const path = location.pathname.replace(/\/+$/, '');
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  return null;
};
const updateScreenUrl = (url: URL, screen: CanonicalScreenId) => {
  const legalPath = legalPaths[screen];
  url.pathname = legalPath ?? '/';
  if (legalPath) url.searchParams.delete('screen');
  else url.searchParams.set('screen', screen);
  if (screen !== 'ai_copilot' && screen !== 'login') url.searchParams.delete('freeModel');
  if (screen !== 'build_guide' && screen !== 'login') url.searchParams.delete('build');
  for (const key of ['q', 'difficulty', 'topic', 'language', 'status', 'page', 'problem', 'course', 'lesson']) {
    url.searchParams.delete(key);
  }
};

const initialScreen = () => {
  const params = new URLSearchParams(location.search);
  if (params.has('screen')) return resolveScreenId(params.get('screen')) || 'landing';
  return screenFromPath() || resolveScreenId(storage.getItem('devmentor_current_screen')) || 'landing';
};

export function useScreenNavigation() {
  const [currentScreen, updateScreen] = useState<CanonicalScreenId>(initialScreen);
  const [navigationDepth, setDepth] = useState(depth);

  useEffect(() => {
    const url = new URL(location.href);
    updateScreenUrl(url, initialScreen());
    history.replaceState({ ...history.state, devmentorDepth: depth() }, '', url);
    const onPop = () => {
      updateScreen(resolveScreenId(new URLSearchParams(location.search).get('screen')) || screenFromPath() || 'landing');
      setDepth(depth());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const setCurrentScreen = useCallback((screen: ScreenId, replace = false) => {
    const target = resolveScreenId(screen);
    if (!target) return;
    const url = new URL(location.href);
    if (!replace && (resolveScreenId(url.searchParams.get('screen')) === target || screenFromPath() === target)) return;
    if (target !== 'login' && !(replace && (target === 'create_project' || target === 'build_guide')) && !(target === 'project_overview' || target === 'architecture_spec' || target === 'roadmap' || target === 'ai_copilot')) {
      url.searchParams.delete('project');
      url.searchParams.delete('item');
    }
    updateScreenUrl(url, target);
    const nextDepth = replace ? depth() : depth() + 1;
    history[replace ? 'replaceState' : 'pushState']({ ...history.state, devmentorDepth: nextDepth }, '', url);
    setDepth(nextDepth);
    updateScreen(target);
  }, []);

  useEffect(() => {
    storage.setItem('devmentor_current_screen', currentScreen);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentScreen]);

  const goBack = (fallback: ScreenId) => {
    if (navigationDepth > 0) history.back();
    else setCurrentScreen(fallback, true);
  };
  return { currentScreen, setCurrentScreen, canGoBack: navigationDepth > 0, goBack };
}
