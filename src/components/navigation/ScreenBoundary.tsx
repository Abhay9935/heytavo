import React from 'react';
import type { ScreenId } from '../../types/blueprint';
import { screenLabels } from '../../navigation/screenRegistry';
import { storage } from '../../utils/browserStorage';
import { DevMentorLogo } from '../brand/DevMentorLogo';

export function ScreenLoader() {
  return (
    <div className="min-h-[240px] flex flex-col items-center justify-center gap-3 text-ui-muted" role="status" aria-live="polite">
      <DevMentorLogo variant="icon" size="md" animated className="dm-logo-loading" decorative />
      <span className="text-sm">Loading your HeyTavo workspace…</span>
    </div>
  );
}

export class WorkspaceErrorBoundary extends React.Component<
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
