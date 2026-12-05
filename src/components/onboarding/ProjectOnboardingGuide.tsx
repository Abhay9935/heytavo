import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Compass, X } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { storage } from '../../utils/browserStorage';

type OnboardingState = { completed: string[]; skipped?: boolean };

type Step = {
  id: string;
  title: string;
  description: string;
  screen?: ScreenId;
};

const readState = (key: string): OnboardingState => {
  try {
    const value = JSON.parse(storage.getItem(key) || '{}') as Partial<OnboardingState>;
    return {
      completed: Array.isArray(value.completed) ? value.completed.filter((item): item is string => typeof item === 'string') : [],
      skipped: value.skipped === true,
    };
  } catch {
    return { completed: [] };
  }
};

export function ProjectOnboardingGuide({
  userId,
  project,
  currentScreen,
  onNavigate,
}: {
  userId: string;
  project: Project;
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
}) {
  const key = `devmentor_onboarding:${userId}:${project.id}`;
  const steps = useMemo<Step[]>(() => [
    { id: 'project', title: 'Create your project', description: 'Your project is saved and ready for project-aware guidance.' },
    { id: 'brief', title: 'Review the project brief', description: 'Confirm requirements, user behavior, validation, and acceptance criteria.', screen: 'specification' },
    { id: 'architecture', title: 'Review the architecture', description: 'Understand the major system decisions and boundaries before building.', screen: 'architecture_spec' },
    { id: 'roadmap', title: 'Review the roadmap', description: 'See the implementation sequence and the evidence required to finish each task.', screen: 'roadmap' },
    { id: 'build', title: 'Start the first implementation task', description: 'Use the implementation guide for the first verifiable build step.', screen: 'build_guide' },
  ], []);
  const [state, setState] = useState<OnboardingState>(() => readState(key));

  const persist = (next: OnboardingState) => {
    setState(next);
    storage.setItem(key, JSON.stringify(next));
  };

  useEffect(() => {
    setState(readState(key));
  }, [key]);

  useEffect(() => {
    if (state.skipped) return;
    const completed = new Set(state.completed);
    completed.add('project');
    const visited = steps.find((step) => step.screen === currentScreen);
    if (visited) completed.add(visited.id);
    const next = [...completed];
    if (next.length !== state.completed.length || next.some((item) => !state.completed.includes(item))) {
      persist({ ...state, completed: next });
    }
    // We intentionally react to screen changes; state is compared before writing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentScreen, key]);

  if (state.skipped || currentScreen !== 'project_overview') return null;
  const completed = new Set(state.completed);
  completed.add('project');
  const done = steps.filter((step) => completed.has(step.id)).length;
  if (done >= steps.length) return null;
  const nextStep = steps.find((step) => !completed.has(step.id)) || steps[steps.length - 1];

  return (
    <section className="mb-4 rounded-2xl border border-ui-accent/25 bg-[linear-gradient(135deg,rgba(124,58,237,.08),rgba(6,182,212,.035))] p-4 sm:p-5" aria-label="HeyTavo onboarding">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[9px] uppercase tracking-[.18em] text-ui-accent">
            <Compass className="h-4 w-4" /> Guided setup · Step {Math.min(done + 1, steps.length)} of {steps.length}
          </div>
          <h2 className="mt-2 text-sm font-semibold text-ui-ink">{nextStep.title}</h2>
          <p className="mt-1 max-w-3xl text-[10px] leading-5 text-ui-muted">{nextStep.description}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {nextStep.screen && (
            <button onClick={() => onNavigate(nextStep.screen!)} className="min-h-10 rounded-xl bg-ui-solid px-4 py-2 text-[10px] font-semibold text-ui-on-solid">
              Continue setup <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
            </button>
          )}
          <button onClick={() => persist({ ...state, skipped: true })} className="min-h-10 rounded-xl border border-ui-line px-3 py-2 text-[10px] text-ui-muted hover:text-ui-ink">
            <X className="mr-1 inline h-3.5 w-3.5" /> Skip tour
          </button>
        </div>
      </div>
    </section>
  );
}
