import React from 'react';
import { Blocks, Bot, CheckCircle2, Workflow } from 'lucide-react';
import { GlowCard, SectionShell } from './LandingPrimitives';

const problems = [
  {
    icon: Bot,
    title: 'Chat without project memory',
    text: 'Generic assistants make you repeat the stack, architecture, constraints, and current progress before useful work can begin.',
    answer: 'DevMentor carries the active project context into its AI workflows.',
  },
  {
    icon: Blocks,
    title: 'Disconnected developer tools',
    text: 'Architecture, debugging, learning, testing, security, and release work often live in separate tools with no shared next step.',
    answer: 'DevMentor links evidence and actions across one project workflow.',
  },
  {
    icon: Workflow,
    title: 'Progress without evidence',
    text: 'A polished dashboard can still be misleading when scores and completion states are not tied to real activity or verification.',
    answer: 'DevMentor labels plans, recorded evidence, and unverified recommendations separately.',
  },
] as const;

export const ProblemSection: React.FC = () => (
  <SectionShell
    id="problem"
    eyebrow="WHY DEVMENTOR"
    title="AI coding is fast. Keeping the whole project coherent is the hard part."
    description="DevMentor is designed around the gaps that appear after the first prompt: remembering decisions, choosing the next action, connecting specialist workflows, and proving that work is actually complete."
  >
    <div className="grid gap-3 lg:grid-cols-3">
      {problems.map(({ icon: Icon, title, text, answer }) => (
        <GlowCard key={title} className="min-w-0 p-5 sm:p-6">
          <Icon className="h-5 w-5 text-violet-300" />
          <h3 className="mt-4 text-sm font-semibold text-white">{title}</h3>
          <p className="mt-2 text-[11px] leading-6 text-slate-500">{text}</p>
          <div className="mt-4 flex gap-2 border-t border-white/5 pt-4 text-[10px] leading-5 text-slate-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
            <span>{answer}</span>
          </div>
        </GlowCard>
      ))}
    </div>
  </SectionShell>
);
