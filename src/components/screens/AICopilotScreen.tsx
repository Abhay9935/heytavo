import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Upload, Image as ImageIcon, Bug, WandSparkles, ShieldCheck, BookOpen, Rocket, Paperclip, X, MessageSquareText, ListChecks, Lightbulb, Workflow } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { DevMentorLogo, DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { recordActivity, recordErrorActivity } from '../../utils/activityStore';
import { getAiConversation, saveAiConversation, type PersistedAiMessage } from '../../firebase/aiConversationService';
import { buildMentorProjectEvidence } from '../../utils/mentorContext';

type CopilotMode = 'guided' | 'normal' | 'expert';
type ChatMessage = PersistedAiMessage;

interface AICopilotScreenProps {
  project: Project;
  onNavigate: (screen: ScreenId) => void;
  onUpdateProject?: (project: Project) => void;
}

export const AICopilotScreen: React.FC<AICopilotScreenProps> = ({ project, onNavigate }) => {
  const { user } = useAuth();
  const [mode, setMode] = useState<CopilotMode>(() => {
    const saved = storage.getItem('devmentor_copilot_mode');
    return saved === 'normal' || saved === 'expert' ? saved : 'guided';
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historyLoading,setHistoryLoading]=useState(Boolean(user?.uid));
  const [historyError,setHistoryError]=useState('');

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string>();
  const [imageName, setImageName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active=true;
    if(!user?.uid){setMessages([]);setHistoryLoading(false);return;}
    setHistoryLoading(true);setHistoryError('');
    getAiConversation(user.uid,project.id).then((items)=>{if(active)setMessages(items);}).catch((error)=>{if(active)setHistoryError(userFacingError(error, 'Could not load Mentor AI history.'));}).finally(()=>{if(active)setHistoryLoading(false);});
    return()=>{active=false;};
  },[user?.uid,project.id]);

  const persistMessages=(next:ChatMessage[])=>{
    if(!user?.uid)return;
    saveAiConversation(user.uid,project.id,next.slice(-40)).catch((error)=>setHistoryError(userFacingError(error, 'Mentor AI history could not be saved.')));
  };

  useEffect(() => {
    const userKey = `devmentor_copilot_prefill:${user?.uid || 'anonymous'}`;
    const projectKey = `${userKey}:${project.id}`;
    const prefill = storage.getItem(projectKey) || storage.getItem(userKey);
    if (prefill) {
      setQuestion(prefill);
      storage.removeItem(userKey);
      storage.removeItem(projectKey);
    }
  }, [user?.uid, project.id]);

  const changeMode = (next: CopilotMode) => {
    setMode(next);
    storage.setItem('devmentor_copilot_mode', next);
  };

  const sendRequest = async (message: string, screenshot?: string) => {
    const text = message.trim() || (screenshot ? `Review this screenshot: ${imageName}` : '');
    if (!text) return;
    setLoading(true);
    const userMessage:ChatMessage={role:'user',text,createdAt:new Date().toISOString()};
    setMessages((prev) => { const next=[...prev,userMessage]; persistMessages(next); return next; });
    setQuestion('');
    try {
      const makeRequest = async (forceRefresh = false) => {
        const token = user && typeof user.getIdToken === 'function' ? await user.getIdToken(forceRefresh) : null;
        return fetch('/api/project-assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({
            message: text,
            project,
            projectEvidence: buildMentorProjectEvidence(project, user?.uid),
            imageDataUrl: screenshot,
            copilotMode: mode,
            contextPage: 'AI Mentor · Conversation',
            conversation: messages.slice(-8).map((item) => ({ role: item.role, text: item.text.slice(0, 1800) })),
          }),
        });
      };
      let response = await makeRequest(false);
      if (response.status === 401 && user) response = await makeRequest(true);
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Mentor AI request failed.');
      const assistantMessage:ChatMessage={role:'assistant',text:data.answer,mode:data.mode,model:data.model,createdAt:new Date().toISOString()};
      setMessages((prev) => { const next=[...prev,assistantMessage]; persistMessages(next); return next; });
      if (user?.uid) recordActivity(user.uid, { type:'ai', title:'Mentor AI guidance received', detail:text.slice(0,180), projectId:project.id, screen:'ai_copilot', severity:'info' });
    } catch (error: any) {
      const message = userFacingError(error, 'Mentor AI could not answer. Please retry.');
      setHistoryError(message);
      if (user?.uid) recordErrorActivity(user.uid, `Mentor AI API: ${error instanceof Error ? error.message : String(error)}`, 'ai_copilot', project.id);
    } finally {
      setLoading(false);
    }
  };

  const handleImage = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setHistoryError('Please upload an image smaller than 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { setImageDataUrl(String(reader.result)); setImageName(file.name); };
    reader.readAsDataURL(file);
  };

  const projectEvidence = buildMentorProjectEvidence(project, user?.uid);
  const contextFacts=[`Goal: ${project.appIdea}`,`Frontend: ${project.blueprint.overview.recommendedStack.frontend}`,`Backend: ${project.blueprint.overview.recommendedStack.backend}`,`Database: ${project.blueprint.overview.recommendedStack.database}`,`Auth: ${project.needsLogin?project.blueprint.overview.recommendedStack.auth:'Not required'}`,`AI feature: ${project.needsAI?'Required by project brief':'Optional / not required'}`];
  const goodQuestions=['What is the smallest next feature I should build and why?','Explain this error like I am a beginner, then give the smallest safe fix.','Review this component for loading, empty, error and mobile states.','Which file should own this logic: UI component, hook, API route or database layer?','What security check am I likely to miss before deploying this feature?','Turn this vague feature idea into acceptance criteria before writing code.'];
  const mentorMethod=['Understand the exact goal before generating code','Explain WHAT and WHY in beginner language','Identify the correct file/layer before changes','Make one scoped change instead of rewriting unrelated code','Give an expected result and verification step','Escalate to Security, QA or Release pages when the task belongs there'];

  const workflows = [
    { icon: WandSparkles, label: 'Plan a feature', prompt: 'I want to add a feature to this project. Ask me what feature I want, then guide me one safe step at a time. Do not dump the full implementation until you understand the requirement.' },
    { icon: Bug, label: 'Debug an error', prompt: 'Help me debug an error. Ask me to paste the exact error first, then explain it in beginner language before suggesting changes.' },
    { icon: BookOpen, label: 'Explain code', prompt: 'Help me understand some code. Ask me to paste the code or name the part I do not understand, then explain it simply with an example.' },
    { icon: ShieldCheck, label: 'Check safety', prompt: 'Review the change I am planning for security and beginner mistakes. Ask what I changed, then tell me what to verify before I continue.' },
    { icon: Rocket, label: 'Prepare to launch', prompt: 'Help me prepare this project for deployment. Ask what platform I plan to deploy on, then guide me through the launch checks one at a time.' },
  ];

  return (
    <div className="max-w-7xl mx-auto pb-14 space-y-5">
      <header className="rounded-[30px] p-6 sm:p-8 border border-fuchsia-400/15 bg-[radial-gradient(circle_at_82%_20%,rgba(217,70,239,.13),transparent_28%),linear-gradient(135deg,rgba(17,24,39,.96),rgba(2,6,23,.98))]">
        <div className="grid lg:grid-cols-[1fr_auto] items-center gap-6">
          <div>
            <div className="text-[10px] uppercase tracking-[.25em] text-fuchsia-300">MENTOR AI</div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mt-2">Talk to your project, not another dashboard.</h1>
            <p className="text-xs text-slate-400 mt-3 max-w-2xl leading-6">This tab is only for conversation, debugging, explanations, feature planning, screenshot review, and guided AI help. Roadmap tasks and project statistics are intentionally not repeated here.</p>
          </div>
          <DevMentorLogo variant="mentor" size="lg" animated />
        </div>
      </header>

      <div className="grid lg:grid-cols-[1fr_300px] gap-4 min-h-[650px]">
        <section className="rounded-3xl border border-white/6 bg-slate-950/70 overflow-hidden flex flex-col min-h-[650px]">
          <div className="px-4 py-3 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2"><MessageSquareText className="w-4 h-4 text-fuchsia-300"/><div><div className="text-xs font-bold text-white">Conversation</div><div className="text-[9px] text-slate-600">Project context is included automatically</div></div></div>
            <div className="flex p-1 rounded-xl bg-black/20 border border-white/5">{(['guided','normal','expert'] as CopilotMode[]).map((item) => <button key={item} onClick={() => changeMode(item)} className={`px-3 py-1.5 rounded-lg text-[9px] capitalize ${mode === item ? 'bg-fuchsia-500/15 text-fuchsia-100' : 'text-slate-600'}`}>{item}</button>)}</div>
          </div>

          <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 max-h-[500px]">
            {historyLoading && <div className="text-xs text-slate-600">Loading your saved Mentor AI conversation…</div>}
            {!historyLoading && messages.length===0 && <div className="rounded-2xl border border-dashed border-white/8 p-5 text-xs text-slate-500">No conversation yet for this project. Ask a question below; successful exchanges are saved to your Firebase account.</div>}
            {historyError && <div className="rounded-xl border border-rose-400/15 bg-rose-500/5 p-3 text-[10px] text-rose-200">{historyError}</div>}
            {messages.map((message, index) => <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-6 whitespace-pre-wrap ${message.role === 'user' ? 'bg-fuchsia-600 text-white' : 'bg-black/25 border border-white/6 text-slate-300'}`}>{message.text}{message.role === 'assistant' && message.model && <div className="mt-2 text-[8px] uppercase tracking-wider text-emerald-400">Mentor AI</div>}</div></div>)}
            {loading && <div className="text-xs text-slate-500 flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 animate-spin"/> Mentor AI is thinking…</div>}
          </div>

          <div className="p-4 border-t border-white/5 space-y-3">
            {imageDataUrl && <div className="flex items-center gap-3 rounded-xl bg-black/20 border border-white/5 p-2"><img src={imageDataUrl} alt="Attached screenshot" className="w-14 h-14 rounded-lg object-cover"/><div className="flex-1 min-w-0"><div className="text-[10px] text-white truncate">{imageName}</div><div className="text-[9px] text-slate-600">Screenshot attached to next message</div></div><button onClick={() => { setImageDataUrl(undefined); setImageName(''); }} className="p-2 text-slate-600 hover:text-white"><X className="w-4 h-4"/></button></div>}
            <form onSubmit={(e) => { e.preventDefault(); sendRequest(question, imageDataUrl); if (imageDataUrl) { setImageDataUrl(undefined); setImageName(''); } }} className="flex gap-2">
              <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Tell Mentor AI what you are trying to do…" className="flex-1 h-11 rounded-xl bg-black/25 border border-white/7 px-4 text-xs text-white placeholder-slate-600" />
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleImage(e.target.files?.[0])}/>
              <button type="button" onClick={() => fileRef.current?.click()} className="w-11 h-11 rounded-xl border border-white/7 text-slate-500 hover:text-white grid place-items-center" aria-label="Attach screenshot"><Paperclip className="w-4 h-4"/></button>
              <button disabled={loading || (!question.trim() && !imageDataUrl)} className="w-11 h-11 rounded-xl bg-fuchsia-600 text-white grid place-items-center disabled:opacity-40" aria-label="Send message"><Send className="w-4 h-4"/></button>
            </form>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-white/6 bg-black/15 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-white"><DevMentorLogoIcon className="w-4 h-4"/> Start a guided workflow</div>
            <div className="space-y-2 mt-4">{workflows.map(({ icon: Icon, label, prompt }) => <button key={label} onClick={() => sendRequest(prompt)} disabled={loading} className="w-full min-h-12 px-3 rounded-xl bg-slate-950/70 border border-white/5 text-left flex items-center gap-3 hover:border-fuchsia-400/20 disabled:opacity-40"><Icon className="w-4 h-4 text-fuchsia-300 shrink-0"/><span className="text-[10px] font-semibold text-slate-300">{label}</span></button>)}</div>
          </section>

          <section className="rounded-3xl border border-fuchsia-400/10 bg-fuchsia-500/[.025] p-4"><div className="flex items-center gap-2 text-xs font-bold text-white"><Workflow className="w-4 h-4 text-fuchsia-300"/> Mentor method</div><div className="space-y-2 mt-3">{mentorMethod.map((x,i)=><div key={x} className="text-[10px] text-slate-500 leading-5"><span className="text-fuchsia-300 mr-2">{i+1}.</span>{x}</div>)}</div></section>
          <section className="rounded-3xl border border-cyan-400/10 bg-cyan-500/[.025] p-4">
            <div className="text-[9px] uppercase tracking-wider text-cyan-300">Current AI context</div>
            <div className="text-sm font-bold text-white mt-2">{project.title}</div>
            <p className="text-[10px] text-slate-600 mt-2 leading-5">Mentor AI receives the project blueprint plus recent conversation. It does not automatically edit your external repository from this chat.</p>
            <button onClick={() => onNavigate('ai_lab')} className="mt-4 w-full px-3 py-2.5 rounded-xl border border-cyan-400/15 text-[10px] text-cyan-100 flex items-center justify-center gap-2"><Sparkles className="w-3.5 h-3.5"/> Open advanced AI tools</button>
          </section>

          <section className="rounded-3xl border border-white/5 bg-black/15 p-4"><div className="flex items-center gap-2 text-xs font-bold text-white"><ListChecks className="w-4 h-4 text-cyan-300"/> Project evidence supplied</div><div className="space-y-1.5 mt-3">{contextFacts.map(x=><div key={x} className="text-[9px] text-slate-600">• {x}</div>)}<div className="text-[9px] text-slate-600">• Repository: {projectEvidence.repository?`${projectEvidence.repository.score}/100 · ${projectEvidence.repository.findings.length} prioritized findings supplied`:'not scanned'}</div><div className="text-[9px] text-slate-600">• QA: {projectEvidence.qa.failed} failed · {projectEvidence.qa.passed} passed recorded checks</div><div className="text-[9px] text-slate-600">• Deployment: {projectEvidence.deployment.verified}/{projectEvidence.deployment.totalChecks} recorded checks verified</div><div className="text-[9px] text-slate-600">• Recent recorded errors: {projectEvidence.recentErrors.length}</div></div><p className="mt-3 text-[9px] leading-4 text-slate-700">Runtime evidence comes from project-owned caches hydrated from Firestore or explicit user actions. It may be stale and is not presented as live verification.</p></section>
          <section className="rounded-3xl border border-violet-400/10 bg-violet-500/[.025] p-4"><div className="text-xs font-bold text-white">How to read Mentor AI answers</div><div className="mt-3 space-y-2 text-[9px] leading-4"><div><span className="font-semibold text-cyan-300">Project evidence</span><span className="text-slate-600"> — facts supplied from the saved project or recorded workspace evidence.</span></div><div><span className="font-semibold text-amber-300">AI inference</span><span className="text-slate-600"> — a reasoned interpretation that still needs verification.</span></div><div><span className="font-semibold text-violet-300">Recommendation</span><span className="text-slate-600"> — the next action Mentor AI suggests based on the available evidence.</span></div></div></section>
          <section className="rounded-3xl border border-amber-400/10 bg-amber-500/[.02] p-4"><div className="flex items-center gap-2 text-xs font-bold text-white"><Lightbulb className="w-4 h-4 text-amber-300"/> High-value beginner questions</div><div className="space-y-2 mt-3">{goodQuestions.map(x=><button key={x} onClick={()=>setQuestion(x)} className="w-full text-left rounded-lg border border-white/5 bg-black/20 p-2.5 text-[9px] text-slate-500 hover:text-white">{x}</button>)}</div></section>
          <section className="rounded-3xl border border-white/5 bg-black/15 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-white"><ImageIcon className="w-4 h-4 text-violet-300"/> Screenshot review</div>
            <p className="text-[10px] text-slate-600 mt-2 leading-5">Attach a screenshot beside the message box and ask Mentor AI about UI hierarchy, mobile layout, accessibility, or a visible bug.</p>
            <button onClick={() => fileRef.current?.click()} className="mt-3 w-full px-3 py-2.5 rounded-xl border border-dashed border-violet-400/15 text-[10px] text-violet-200 flex items-center justify-center gap-2"><Upload className="w-3.5 h-3.5"/> Add screenshot</button>
          </section>
        </aside>
      </div>
    </div>
  );
};
