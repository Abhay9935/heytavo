import { storage } from '../../utils/browserStorage';
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, CircleDot, Sparkles, Wrench } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { screenLabels } from '../navigation/NavigationChrome';
import { useAuth } from '../../firebase/authContext';
import { readRepositoryReport } from '../../utils/repositoryStorage';
import { deriveNextAction } from '../../utils/projectIntelligence';

type CopilotMode = 'guided' | 'normal' | 'expert';
type ContextAction = { label: string; prompt: string };

const screenActions: Partial<Record<ScreenId, ContextAction[]>> = {
  pages_planner: [
    { label:'Find missing pages', prompt:'Review only the Required Pages specification. Identify genuinely missing routes/screens required by the project core workflow. Do not invent optional pages just to increase the count.' },
    { label:'Generate acceptance criteria', prompt:'For the currently planned pages, generate concise acceptance criteria covering primary action, loading, empty, validation, error and permission states.' },
  ],
  frontend_planner: [
    { label:'Review component boundaries', prompt:'Review the frontend component structure for oversized or duplicated responsibilities. Suggest the smallest useful component split and explain why.' },
    { label:'Review state strategy', prompt:'Review client state and hooks for this project. Explain which state should stay local, shared, URL-derived, or server-derived.' },
  ],
  backend_planner: [
    { label:'Review API contracts', prompt:'Review the current API contracts only. Find missing validation, auth checks, response contracts and realistic error cases.' },
    { label:'Check trust boundaries', prompt:'Explain the backend trust boundary for this project. Identify what must never be trusted from the browser and how to verify each sensitive operation.' },
  ],
  database_planner: [
    { label:'Find missing entities', prompt:'Review the current data model against the project workflows. Identify only domain entities or relationships that are genuinely missing.' },
    { label:'Review indexing & integrity', prompt:'Review likely query/index needs, ownership fields, uniqueness/integrity rules and data lifecycle risks for the current database model.' },
  ],
  auth_planner: [
    { label:'Review auth flow', prompt:'Review sign-in, session restoration, protected routes, roles and authorization boundaries. Separate authentication from authorization clearly.' },
    { label:'Find role/session mistakes', prompt:'Look for likely role, session expiry, ownership and protected-route mistakes based on the current authentication plan. Give verification steps.' },
  ],
  uiux_planner: [
    { label:'Improve mobile UX', prompt:'Review the current UI/UX requirements for mobile usability, hierarchy, touch targets, empty/loading/error states and responsive behavior.' },
    { label:'Improve accessibility', prompt:'Review the current UI/UX accessibility requirements and suggest the highest-value missing keyboard, focus, semantic, contrast and status-feedback checks.' },
  ],
  repository_health: [
    { label:'Prioritize findings', prompt:'Based only on the latest repository scan evidence available in project context, prioritize what should be fixed first and explain why. Do not claim runtime verification.' },
    { label:'Explain a finding', prompt:'Help me understand one repository finding in beginner language. Ask me which finding if it is not clear, then explain impact, safest fix and verification.' },
  ],
  security: [
    { label:'Explain a vulnerability', prompt:'Explain the most important currently documented security risk in beginner language: what it is, why it matters, where enforcement belongs and how to verify the fix.' },
    { label:'Generate verification steps', prompt:'Turn the current security controls into practical verification steps. Focus on unauthorized access, secrets, validation, content safety and abuse limits.' },
  ],
  testing: [
    { label:'Find missing QA', prompt:'Review the documented test scenarios and identify the most important missing regression, edge, authorization, recovery, responsive or accessibility scenarios.' },
    { label:'Explain failed test', prompt:'Help me debug a recorded failed QA scenario. Ask which failed scenario if needed, then explain reproduction, likely causes, smallest safe fix and re-test steps.' },
  ],
  deployment: [
    { label:'Review launch readiness', prompt:'Review launch readiness using only recorded project, QA, repository and deployment-check evidence. Separate verified facts from recommendations.' },
    { label:'Explain env & rollback', prompt:'Explain the project environment-variable, staging, monitoring and rollback plan in beginner language, including what must be verified before production.' },
  ],
  build_guide: [
    { label:'Explain this build step', prompt:'Use the active Build With DevMentor phase. Explain the next step with WHAT, WHY, WHERE, HOW, WHICH AI TOOL, COPYABLE PROMPT, EXPECTED RESULT, VERIFY and IF IT FAILS. Do not claim implementation or verification without evidence.' },
    { label:'Give me the right prompt', prompt:'For the active project and build phase, generate the best project-aware prompt for the recommended AI/coding tool. Include real stack, API/database/auth context, integration steps and verification. Label suggested files instead of pretending they exist.' },
  ],
  roadmap: [
    { label:'Explain next task', prompt:'Explain the next unfinished roadmap task with WHAT, WHY, WHERE, HOW, EXPECTED RESULT, VERIFY and IF IT FAILS.' },
    { label:'Review dependencies', prompt:'Review the current roadmap sequence for obvious dependency/order mistakes without silently changing or completing tasks.' },
  ],
  feature_builder: [
    { label:'Review feature impact', prompt:'Review the feature currently being considered. Explain which architecture areas are affected and which are not, with reasons.' },
    { label:'Reduce feature scope', prompt:'Help reduce the requested feature to the smallest useful beginner-friendly vertical slice that can be verified independently.' },
  ],
};

export const CopilotDock: React.FC<{ project: Project; currentScreen: ScreenId; onNavigate: (screen: ScreenId) => void }> = ({ project, currentScreen, onNavigate }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<CopilotMode>(() => ((value => value === 'normal' || value === 'expert' ? value : 'guided')(storage.getItem('devmentor_copilot_mode') as CopilotMode | null)));
  const [aiHintsEnabled, setAiHintsEnabled] = useState(() => storage.getItem('devmentor_ai_hints') !== 'off');
  const [beginnerMode, setBeginnerMode] = useState(() => storage.getItem('devmentor_beginner_explanation') !== 'off');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const syncPreferences = () => {
      setAiHintsEnabled(storage.getItem('devmentor_ai_hints') !== 'off');
      setBeginnerMode(storage.getItem('devmentor_beginner_explanation') !== 'off');
      const value = storage.getItem('devmentor_copilot_mode');
      setMode(value === 'normal' || value === 'expert' ? value : 'guided');
    };
    const refresh = () => setTick((value) => value + 1);
    window.addEventListener('devmentor-preferences-changed', syncPreferences);
    window.addEventListener('devmentor-activity-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('devmentor-preferences-changed', syncPreferences);
      window.removeEventListener('devmentor-activity-changed', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const repositoryReport = useMemo(() => readRepositoryReport(user?.uid, project.id), [user?.uid, project.id, currentScreen, tick]);
  const recommendation = useMemo(() => deriveNextAction({ project, userId:user?.uid, repositoryReport }), [project, user?.uid, repositoryReport, tick]);
  const actions = screenActions[currentScreen] || [
    { label:'What should I do next?', prompt:'Use the available project evidence to give me exactly one highest-priority next action. Explain why it outranks the alternatives and how I can verify completion.' },
    { label:'Explain current page', prompt:`Explain the purpose of ${screenLabels[currentScreen]} for this project and what a beginner should verify before moving forward.` },
  ];

  const chooseMode = (value: CopilotMode) => { setMode(value); storage.setItem('devmentor_copilot_mode', value); };
  const ask = (prompt: string) => {
    const beginnerContract = beginnerMode ? '\n\nUse beginner mode: structure the answer as WHAT, WHY, WHERE, HOW, EXPECTED RESULT, VERIFY, and IF IT FAILS when applicable.' : '';
    storage.setItem(`devmentor_copilot_prefill:${user?.uid || 'anonymous'}`, `${prompt}\n\nCurrent page: ${screenLabels[currentScreen]}. Project: ${project.title}.${beginnerContract}`);
    onNavigate('ai_copilot');
    setOpen(false);
  };

  return <div className="hidden md:block fixed right-4 bottom-4 z-30">
    {open && <section className="glass-panel rounded-2xl w-[350px] mb-2 overflow-hidden shadow-2xl" aria-label="DevMentor Copilot">
      <div className="p-4 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2"><div className="w-8 h-8 rounded-xl bg-violet-500/8 border border-violet-400/15 grid place-items-center"><DevMentorLogoIcon className="w-5 h-5" /></div><div><div className="text-xs font-bold text-white">Mentor AI</div><div className="text-[9px] text-slate-500">Context: {screenLabels[currentScreen]}</div></div></div>
        <button onClick={()=>setOpen(false)} aria-label="Collapse Mentor AI" className="text-slate-500 hover:text-white"><ChevronDown className="w-4 h-4" /></button>
      </div>
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/15 border border-white/5">{(['guided','normal','expert'] as CopilotMode[]).map((item)=><button key={item} onClick={()=>chooseMode(item)} className={`py-1.5 rounded-lg text-[9px] capitalize ${mode===item?'bg-violet-500/15 text-violet-100 border border-violet-400/20':'text-slate-500'}`}>{item}</button>)}</div>

        {aiHintsEnabled ? <div className="rounded-xl border border-cyan-400/12 bg-cyan-500/[.035] p-3"><div className="flex items-center gap-1.5 text-[9px] uppercase tracking-wider text-cyan-300"><CircleDot className="w-3 h-3"/> Evidence-backed next action</div><div className="text-xs font-semibold text-white mt-2">{recommendation.title}</div><div className="text-[10px] text-slate-500 mt-1 leading-5">{recommendation.why}</div><button onClick={()=>onNavigate(recommendation.screen)} className="text-[10px] text-cyan-300 mt-3">Open {screenLabels[recommendation.screen]} →</button></div> : <button onClick={()=>onNavigate('settings')} className="w-full rounded-xl p-3 text-left border border-white/5 bg-black/10"><div className="text-[9px] uppercase tracking-wider text-slate-600">Proactive hints disabled</div><div className="text-[10px] text-slate-500 mt-1">Enable them in Settings for evidence-backed next-step suggestions.</div></button>}

        <div><div className="text-[9px] uppercase tracking-wider text-slate-600 mb-2">Actions for this page</div><div className="grid grid-cols-2 gap-2">{actions.map((action)=><button key={action.label} onClick={()=>ask(action.prompt)} className="min-h-12 rounded-xl border border-white/5 bg-black/10 p-2.5 text-left text-[10px] text-slate-300 hover:border-fuchsia-400/15"><Sparkles className="w-3.5 h-3.5 text-fuchsia-300 mb-1.5"/>{action.label}</button>)}</div></div>

        <div className="grid grid-cols-2 gap-2"><button onClick={()=>ask(`Explain my recommended next action: ${recommendation.title}. Why: ${recommendation.why}. Where: ${recommendation.where}.`)} className="min-h-10 rounded-xl border border-white/5 bg-black/10 text-[10px] text-slate-300 flex items-center justify-center gap-1.5"><Sparkles className="w-3.5 h-3.5"/> Explain Next</button><button onClick={()=>ask(`Start a Do It With Me workflow for: ${recommendation.title}. Use checkpoints and do not claim a step is complete until I verify it.`)} className="min-h-10 rounded-xl border border-white/5 bg-black/10 text-[10px] text-slate-300 flex items-center justify-center gap-1.5"><Wrench className="w-3.5 h-3.5"/> Do It With Me</button></div>
        <button onClick={()=>onNavigate('ai_copilot')} className="w-full min-h-10 rounded-xl bg-gradient-to-r from-violet-600/70 to-indigo-600/70 border border-violet-400/20 text-[10px] font-semibold text-white">Open Mentor AI Chat</button>
      </div>
    </section>}
    <button onClick={()=>setOpen((v)=>!v)} aria-label={open?'Collapse Mentor AI':'Open Mentor AI'} className="ml-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600/90 to-indigo-600/90 border border-violet-300/25 shadow-[0_12px_35px_rgba(124,58,237,.3)] grid place-items-center text-white">{open?<ChevronUp className="w-5 h-5"/>:<DevMentorLogoIcon className="w-7 h-7"/>}</button>
  </div>;
};
