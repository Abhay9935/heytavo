import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Bug, Code2, WandSparkles, ShieldCheck, BookOpen, Rocket, Paperclip, X, MessageSquareText, ListChecks } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { DevMentorLogo, DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { recordActivity, recordErrorActivity } from '../../utils/activityStore';
import { getAiConversation, saveAiConversation, type PersistedAiMessage } from '../../firebase/aiConversationService';
import { buildMentorProjectEvidence } from '../../utils/mentorContext';
import { askFirebaseMentor } from '../../firebase/aiLogicService';

type CopilotMode = 'guided' | 'normal' | 'expert';
type ChatMessage = PersistedAiMessage;

interface AICopilotScreenProps {
  project: Project;
}

export const AICopilotScreen: React.FC<AICopilotScreenProps> = ({ project }) => {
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
    getAiConversation(user.uid,project.id).then((items)=>{if(active)setMessages(items);}).catch((error)=>{if(active)setHistoryError(userFacingError(error, 'Could not load HeyTavo history.'));}).finally(()=>{if(active)setHistoryLoading(false);});
    return()=>{active=false;};
  },[user?.uid,project.id]);

  const persistMessages=(next:ChatMessage[])=>{
    if(!user?.uid)return;
    saveAiConversation(user.uid,project.id,next.slice(-40)).catch((error)=>setHistoryError(userFacingError(error, 'HeyTavo history could not be saved.')));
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
      const data = await askFirebaseMentor({
        message: text,
        project,
        projectEvidence: buildMentorProjectEvidence(project, user?.uid),
        imageDataUrl: screenshot,
        copilotMode: mode,
        contextPage: 'HeyTavo · Conversation',
        milestoneId: new URLSearchParams(location.search).get('item') || undefined,
        conversation: messages.slice(-8).map((item) => ({ role: item.role, text: item.text.slice(0, 1800) })),
      });
      const assistantMessage:ChatMessage={role:'assistant',text:data.answer,mode:data.mode,model:data.model,createdAt:new Date().toISOString()};
      setMessages((prev) => { const next=[...prev,assistantMessage]; persistMessages(next); return next; });
      if (user?.uid) recordActivity(user.uid, { type:'ai', title:'HeyTavo guidance received', detail:text.slice(0,180), projectId:project.id, screen:'ai_copilot', severity:'info' });
    } catch (error: any) {
      const message = userFacingError(error, 'HeyTavo could not answer. Please retry.');
      setHistoryError(message);
      if (user?.uid) recordErrorActivity(user.uid, `HeyTavo API: ${error instanceof Error ? error.message : String(error)}`, 'ai_copilot', project.id);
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

  const workflows = [
    { icon: WandSparkles, label: 'Plan a feature', prompt: 'I want to add a feature to this project. Ask me what feature I want, then guide me one safe step at a time. Do not dump the full implementation until you understand the requirement.' },
    { icon: Bug, label: 'Debug an error', prompt: 'Help me debug an error. Ask me to paste the exact error first, then explain it in beginner language before suggesting changes.' },
    { icon: BookOpen, label: 'Explain code', prompt: 'Help me understand some code. Ask me to paste the code or name the part I do not understand, then explain it simply with an example.' },
    { icon: Code2, label: 'Review code', prompt: 'Ask me for the code or diff and its intended behavior. Review it for correctness, maintainability, and missing tests using the active project as context.' },
    { icon: ShieldCheck, label: 'Check safety', prompt: 'Review the change I am planning for security and beginner mistakes. Ask what I changed, then tell me what to verify before I continue.' },
    { icon: Rocket, label: 'Prepare to launch', prompt: 'Help me prepare this project for deployment. Ask what platform I plan to deploy on, then guide me through the launch checks one at a time.' },
  ];

  return (
    <div className="max-w-7xl mx-auto pb-14 space-y-5">
      <header className="rounded-[30px] p-5 sm:p-6 border border-fuchsia-400/15 bg-[radial-gradient(circle_at_82%_20%,rgba(217,70,239,.13),transparent_28%),linear-gradient(135deg,rgba(17,24,39,.96),rgba(2,6,23,.98))]">
        <div className="grid lg:grid-cols-[1fr_auto] items-center gap-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-white">HeyTavo</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Review code, debug issues, and plan your next change with the context of {project.title}.</p>
          </div>
          <DevMentorLogo variant="mentor" size="lg" animated />
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="rounded-3xl border border-white/6 bg-slate-950/70 overflow-hidden flex min-h-96 flex-col">
          <div className="px-4 py-3 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2"><MessageSquareText className="w-4 h-4 text-fuchsia-300"/><div><div className="text-xs font-bold text-white">Conversation</div><div className="text-[9px] text-slate-600">Project context is included automatically</div></div></div>
            <div className="flex p-1 rounded-xl bg-black/20 border border-white/5">{(['guided','normal','expert'] as CopilotMode[]).map((item) => <button key={item} onClick={() => changeMode(item)} className={`px-3 py-1.5 rounded-lg text-[9px] capitalize ${mode === item ? 'bg-fuchsia-500/15 text-fuchsia-100' : 'text-slate-600'}`}>{item}</button>)}</div>
          </div>

          <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 max-h-[500px]">
            {historyLoading && <div className="text-xs text-slate-600">Loading your saved HeyTavo conversation…</div>}
            {!historyLoading && messages.length===0 && <div className="rounded-2xl border border-dashed border-white/8 p-5 text-xs text-slate-500">Hi, I’m HeyTavo. Ask me about your project. This conversation is saved to your account.</div>}
            {historyError && <div className="rounded-xl border border-rose-400/15 bg-rose-500/5 p-3 text-[10px] text-rose-200">{historyError}</div>}
            {messages.map((message, index) => <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-6 whitespace-pre-wrap ${message.role === 'user' ? 'bg-fuchsia-600 text-white' : 'bg-black/25 border border-white/6 text-slate-300'}`}>{message.text}{message.role === 'assistant' && message.model && <div className="mt-2 text-[8px] uppercase tracking-wider text-emerald-400">HeyTavo</div>}</div></div>)}
            {loading && <div className="text-xs text-slate-500 flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 animate-spin"/> HeyTavo is thinking…</div>}
          </div>

          <div className="p-4 border-t border-white/5 space-y-3">
            {imageDataUrl && <div className="flex items-center gap-3 rounded-xl bg-black/20 border border-white/5 p-2"><img src={imageDataUrl} alt="Attached screenshot" className="w-14 h-14 rounded-lg object-cover"/><div className="flex-1 min-w-0"><div className="text-[10px] text-white truncate">{imageName}</div><div className="text-[9px] text-slate-600">Screenshot attached to next message</div></div><button onClick={() => { setImageDataUrl(undefined); setImageName(''); }} className="p-2 text-slate-600 hover:text-white"><X className="w-4 h-4"/></button></div>}
            <form onSubmit={(e) => { e.preventDefault(); sendRequest(question, imageDataUrl); if (imageDataUrl) { setImageDataUrl(undefined); setImageName(''); } }} className="flex gap-2">
              <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Tell HeyTavo what you are trying to do…" className="min-w-0 flex-1 h-11 rounded-xl bg-black/25 border border-white/7 px-4 text-xs text-white placeholder-slate-600" />
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleImage(e.target.files?.[0])}/>
              <button type="button" onClick={() => fileRef.current?.click()} className="w-11 h-11 shrink-0 rounded-xl border border-white/7 text-slate-500 hover:text-white grid place-items-center" aria-label="Attach screenshot"><Paperclip className="w-4 h-4"/></button>
              <button disabled={loading || (!question.trim() && !imageDataUrl)} className="w-11 h-11 shrink-0 rounded-xl bg-fuchsia-600 text-white grid place-items-center disabled:opacity-40" aria-label="Send message"><Send className="w-4 h-4"/></button>
            </form>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-white/6 bg-black/15 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-white"><DevMentorLogoIcon className="w-4 h-4"/> Start a guided workflow</div>
            <div className="space-y-2 mt-4">{workflows.map(({ icon: Icon, label, prompt }) => <button key={label} onClick={() => sendRequest(prompt)} disabled={loading} className="w-full min-h-12 px-3 rounded-xl bg-slate-950/70 border border-white/5 text-left flex items-center gap-3 hover:border-fuchsia-400/20 disabled:opacity-40"><Icon className="w-4 h-4 text-fuchsia-300 shrink-0"/><span className="text-[10px] font-semibold text-slate-300">{label}</span></button>)}</div>
          </section>

          <details className="rounded-2xl border border-white/8 bg-black/15 p-4">
            <summary className="cursor-pointer text-sm font-medium text-slate-200">
              <ListChecks className="mr-2 inline size-4 text-cyan-300" /> Project context
            </summary>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
              {contextFacts.map((fact) => <li key={fact}>{fact}</li>)}
              {projectEvidence.repository && <li>Repository: {projectEvidence.repository.findings.length} prioritized findings</li>}
              <li>QA: {projectEvidence.qa.failed} failed and {projectEvidence.qa.passed} passed checks</li>
              <li>Deployment: {projectEvidence.deployment.verified}/{projectEvidence.deployment.totalChecks} verified</li>
            </ul>
          </details>
        </aside>
      </div>
    </div>
  );
};
