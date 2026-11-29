import { ShieldCheck } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { SectionShell } from './LandingPrimitives';

interface SectionProps {
  onNavigate: (screen: ScreenId) => void;
}

export function MentorSection({ onNavigate }: SectionProps) {
  return (
    <SectionShell id="mentor-demo" title="AI Mentor">
      <div className="glass-panel flex flex-col items-start gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <DevMentorLogoIcon className="mt-1 shrink-0" />
          <p className="max-w-xl text-sm leading-6 text-slate-300">Use your saved blueprint and project context to review code, debug issues, and make architecture decisions.</p>
        </div>
        <button onClick={() => onNavigate('ai_copilot')} className="landing-button landing-button-primary shrink-0">Open AI Mentor <span>→</span></button>
      </div>
    </SectionShell>
  );
}

export function RepositorySection({ onNavigate }: SectionProps) {
  return (
    <SectionShell id="repository" title="Production readiness">
      <div className="glass-panel flex flex-col items-start gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 size-6 shrink-0 text-cyan-300" />
          <p className="max-w-xl text-sm leading-6 text-slate-300">Review security controls and repository findings, then track testing and launch checks in the release plan.</p>
        </div>
        <button onClick={() => onNavigate('deployment')} className="landing-button landing-button-primary shrink-0">Open deployment plan <span>→</span></button>
      </div>
    </SectionShell>
  );
}
