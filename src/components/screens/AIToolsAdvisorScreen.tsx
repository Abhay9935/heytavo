import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useMemo, useState } from 'react';
import {
  Bot,
  Search,
  SlidersHorizontal,
  Scale,
  Heart,
  HeartOff,
  ExternalLink,
  Download,
  Laptop,
  Globe2,
  Code2,
  Sparkles,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  Workflow,
  Send,
  ShieldCheck,
  Clock3,
  Wrench,
} from 'lucide-react';
import { Project } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';

interface AIToolsAdvisorScreenProps {
  project: Project;
}

type Pricing = 'Free' | 'Freemium' | 'Paid' | 'Open Source';
type Level = 'Beginner' | 'Intermediate' | 'Advanced';
type Tab = 'discover' | 'compare' | 'toolkit' | 'stack';

type AITool = {
  id: string;
  name: string;
  provider: string;
  category: string[];
  pricing: Pricing;
  platforms: string[];
  interfaces: string[];
  level: Level[];
  bestFor: string;
  capabilities: string[];
  limitations: string;
  local: boolean;
  api: boolean;
  openSource: boolean;
  website: string;
  docs?: string;
  install: 'browser' | 'desktop' | 'extension' | 'self-hosted';
  ease: number;
  features: number;
  integration: number;
  docsScore: number;
};

const TOOLS: AITool[] = [
  { id:'chatgpt', name:'ChatGPT', provider:'OpenAI', category:['Research','Writing','Coding','Education','Data'], pricing:'Freemium', platforms:['Web','macOS','Windows','Android','iOS'], interfaces:['Website','Desktop App','Mobile App','API'], level:['Beginner','Intermediate','Advanced'], bestFor:'General AI assistance, coding help, research workflows, writing and analysis.', capabilities:['AI chat','Coding','Research','File analysis','Data analysis'], limitations:'Exact plan limits, model access and feature availability can change.', local:false, api:true, openSource:false, website:'https://chatgpt.com/', docs:'https://platform.openai.com/docs/', install:'browser', ease:5, features:5, integration:5, docsScore:5 },
  { id:'gemini', name:'Mentor AI', provider:'Google', category:['Research','Coding','Education','Writing','Multimodal'], pricing:'Freemium', platforms:['Web','Android','iOS'], interfaces:['Website','Mobile App','API'], level:['Beginner','Intermediate','Advanced'], bestFor:'Multimodal assistance, Google ecosystem workflows and Mentor AI-powered app features.', capabilities:['AI chat','Multimodal input','Coding','Research','API'], limitations:'Model and quota availability varies by product and account.', local:false, api:true, openSource:false, website:'https://gemini.google.com/', docs:'https://ai.google.dev/gemini-api/docs', install:'browser', ease:5, features:5, integration:5, docsScore:5 },
  { id:'claude', name:'Claude', provider:'Anthropic', category:['Coding','Writing','Research','Documentation'], pricing:'Freemium', platforms:['Web','macOS','Windows','Android','iOS'], interfaces:['Website','Desktop App','Mobile App','API'], level:['Beginner','Intermediate','Advanced'], bestFor:'Long-form reasoning, code explanation, architecture discussion and writing.', capabilities:['AI chat','Coding','Documents','Reasoning','API'], limitations:'Usage limits and model availability depend on plan and region.', local:false, api:true, openSource:false, website:'https://claude.ai/', docs:'https://docs.anthropic.com/', install:'browser', ease:5, features:5, integration:4, docsScore:5 },
  { id:'cursor', name:'Cursor', provider:'Cursor', category:['Coding','Debugging','Git'], pricing:'Freemium', platforms:['macOS','Windows','Linux'], interfaces:['Desktop App'], level:['Beginner','Intermediate','Advanced'], bestFor:'AI-assisted software development with repository-aware editing.', capabilities:['Code generation','Repository context','Debugging','Agent editing','AI chat'], limitations:'Best value comes from opening a real codebase; plan limits can change.', local:false, api:false, openSource:false, website:'https://cursor.com/', install:'desktop', ease:4, features:5, integration:5, docsScore:4 },
  { id:'windsurf', name:'Windsurf', provider:'Windsurf', category:['Coding','Debugging','Git'], pricing:'Freemium', platforms:['macOS','Windows','Linux'], interfaces:['Desktop App'], level:['Beginner','Intermediate','Advanced'], bestFor:'Agentic coding and multi-file changes in an IDE-style workflow.', capabilities:['Code generation','Agent workflows','Repository context','Debugging'], limitations:'Capabilities and included usage change with product updates.', local:false, api:false, openSource:false, website:'https://windsurf.com/', install:'desktop', ease:4, features:5, integration:5, docsScore:4 },
  { id:'copilot', name:'GitHub Copilot', provider:'GitHub', category:['Coding','Git','Debugging'], pricing:'Paid', platforms:['macOS','Windows','Linux','Web'], interfaces:['VS Code Extension','Desktop App','Website'], level:['Beginner','Intermediate','Advanced'], bestFor:'Coding assistance directly inside supported IDE and GitHub workflows.', capabilities:['Completions','Chat','Code review assistance','IDE integration'], limitations:'Entitlements, free access programs and plan features should be checked before purchase.', local:false, api:false, openSource:false, website:'https://github.com/features/copilot', install:'extension', ease:4, features:4, integration:5, docsScore:5 },
  { id:'replit', name:'Replit', provider:'Replit', category:['Coding','Website development','Deployment'], pricing:'Freemium', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate'], bestFor:'Browser-based coding, prototypes and fast deployable app experiments.', capabilities:['Browser IDE','AI coding','Hosting','Collaboration'], limitations:'Advanced compute, private usage and AI limits depend on plan.', local:false, api:false, openSource:false, website:'https://replit.com/', install:'browser', ease:5, features:4, integration:4, docsScore:4 },
  { id:'lovable', name:'Lovable', provider:'Lovable', category:['Website development','UI/UX','Full-stack development'], pricing:'Freemium', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate'], bestFor:'Prompt-to-web-app prototyping for users who want a visual product quickly.', capabilities:['App generation','UI generation','Iteration by chat','Integrations'], limitations:'Generated apps still require testing, security review and code ownership awareness.', local:false, api:false, openSource:false, website:'https://lovable.dev/', install:'browser', ease:5, features:4, integration:4, docsScore:3 },
  { id:'bolt', name:'Bolt', provider:'StackBlitz', category:['Website development','Coding','Full-stack development'], pricing:'Freemium', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate'], bestFor:'Prompt-driven full-stack prototypes that run in a browser development environment.', capabilities:['App generation','Browser IDE','Package install','Preview'], limitations:'Complex production systems still need manual architecture, testing and security work.', local:false, api:false, openSource:false, website:'https://bolt.new/', install:'browser', ease:5, features:4, integration:4, docsScore:3 },
  { id:'v0', name:'v0', provider:'Vercel', category:['UI/UX','Website development','Frontend development'], pricing:'Freemium', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate','Advanced'], bestFor:'Generating and iterating on modern web UI and React-oriented interfaces.', capabilities:['UI generation','Component generation','Visual iteration','Web previews'], limitations:'Generated UI must still be checked for accessibility, data flow and production fit.', local:false, api:false, openSource:false, website:'https://v0.app/', install:'browser', ease:5, features:4, integration:4, docsScore:4 },
  { id:'firebase', name:'Firebase', provider:'Google', category:['Backend development','Database development','Authentication','Deployment'], pricing:'Freemium', platforms:['Web','macOS','Windows','Linux'], interfaces:['Website','CLI','API'], level:['Beginner','Intermediate','Advanced'], bestFor:'Authentication, Firestore, serverless features, hosting and app backends.', capabilities:['Auth','Database','Hosting','Functions','Analytics'], limitations:'Security Rules and production billing need careful configuration.', local:false, api:true, openSource:false, website:'https://firebase.google.com/', docs:'https://firebase.google.com/docs', install:'browser', ease:4, features:5, integration:5, docsScore:5 },
  { id:'supabase', name:'Supabase', provider:'Supabase', category:['Backend development','Database development','Authentication'], pricing:'Freemium', platforms:['Web','macOS','Windows','Linux'], interfaces:['Website','CLI','API'], level:['Beginner','Intermediate','Advanced'], bestFor:'PostgreSQL-based backend, authentication, storage and APIs.', capabilities:['PostgreSQL','Auth','Storage','Edge functions','APIs'], limitations:'Row Level Security must be designed correctly; usage limits vary by plan.', local:false, api:true, openSource:true, website:'https://supabase.com/', docs:'https://supabase.com/docs', install:'browser', ease:4, features:5, integration:5, docsScore:5 },
  { id:'perplexity', name:'Perplexity', provider:'Perplexity', category:['Research','Web search','Education'], pricing:'Freemium', platforms:['Web','Android','iOS'], interfaces:['Website','Mobile App'], level:['Beginner','Intermediate','Advanced'], bestFor:'Web-connected research and source-oriented answers.', capabilities:['Web search','Research','Citations','Summaries'], limitations:'Source quality still needs evaluation; plan/model access can change.', local:false, api:true, openSource:false, website:'https://www.perplexity.ai/', install:'browser', ease:5, features:4, integration:3, docsScore:4 },
  { id:'figma', name:'Figma', provider:'Figma', category:['UI/UX','Design'], pricing:'Freemium', platforms:['Web','macOS','Windows'], interfaces:['Website','Desktop App'], level:['Beginner','Intermediate','Advanced'], bestFor:'Interface design, prototyping, design systems and team collaboration.', capabilities:['UI design','Prototyping','Design systems','Collaboration','AI-assisted design features'], limitations:'Some collaboration and advanced features depend on workspace plan.', local:false, api:true, openSource:false, website:'https://www.figma.com/', install:'browser', ease:4, features:5, integration:5, docsScore:5 },
  { id:'canva', name:'Canva', provider:'Canva', category:['Graphic design','Presentations','Image generation','Social media'], pricing:'Freemium', platforms:['Web','macOS','Windows','Android','iOS'], interfaces:['Website','Desktop App','Mobile App'], level:['Beginner','Intermediate'], bestFor:'Fast visual content, presentations, social graphics and lightweight AI creation.', capabilities:['Design','Presentations','Image tools','Templates','Collaboration'], limitations:'Advanced brand and AI features may be plan-limited.', local:false, api:false, openSource:false, website:'https://www.canva.com/', install:'browser', ease:5, features:4, integration:3, docsScore:4 },
  { id:'midjourney', name:'Midjourney', provider:'Midjourney', category:['Image generation','Design'], pricing:'Paid', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate','Advanced'], bestFor:'High-quality generative imagery and visual exploration.', capabilities:['Image generation','Style exploration','Image variation'], limitations:'Paid access and usage terms should be verified before relying on it for a workflow.', local:false, api:false, openSource:false, website:'https://www.midjourney.com/', install:'browser', ease:4, features:5, integration:2, docsScore:3 },
  { id:'runway', name:'Runway', provider:'Runway', category:['Video generation','Video editing','Image generation'], pricing:'Freemium', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate','Advanced'], bestFor:'AI video generation, editing and visual media workflows.', capabilities:['Video generation','Video editing','Image tools','Creative workflows'], limitations:'Generation quotas and model availability are plan-dependent.', local:false, api:true, openSource:false, website:'https://runwayml.com/', install:'browser', ease:4, features:5, integration:4, docsScore:4 },
  { id:'elevenlabs', name:'ElevenLabs', provider:'ElevenLabs', category:['Audio generation','Text-to-speech','Voice'], pricing:'Freemium', platforms:['Web'], interfaces:['Website','API'], level:['Beginner','Intermediate','Advanced'], bestFor:'Speech generation and voice-based product features.', capabilities:['Text-to-speech','Voice workflows','Audio generation','API'], limitations:'Voice rights, consent and usage limits must be handled carefully.', local:false, api:true, openSource:false, website:'https://elevenlabs.io/', docs:'https://elevenlabs.io/docs', install:'browser', ease:4, features:5, integration:5, docsScore:4 },
  { id:'ollama', name:'Ollama', provider:'Ollama', category:['Local/offline AI','Open-source AI','Coding'], pricing:'Open Source', platforms:['macOS','Windows','Linux'], interfaces:['Desktop App','CLI','API'], level:['Intermediate','Advanced'], bestFor:'Running supported language models locally with strong privacy and developer control.', capabilities:['Local models','CLI','Local API','Offline workflows'], limitations:'Performance depends heavily on RAM, CPU/GPU and model size.', local:true, api:true, openSource:true, website:'https://ollama.com/', docs:'https://github.com/ollama/ollama', install:'desktop', ease:3, features:4, integration:5, docsScore:5 },
  { id:'lmstudio', name:'LM Studio', provider:'LM Studio', category:['Local/offline AI','Open-source AI'], pricing:'Free', platforms:['macOS','Windows','Linux'], interfaces:['Desktop App','API'], level:['Beginner','Intermediate','Advanced'], bestFor:'Graphical local-model experimentation and local API workflows.', capabilities:['Local models','Model download','Chat UI','Local API'], limitations:'Hardware limits determine which models run well.', local:true, api:true, openSource:false, website:'https://lmstudio.ai/', install:'desktop', ease:4, features:4, integration:4, docsScore:4 },
  { id:'n8n', name:'n8n', provider:'n8n', category:['Automation','AI agents','API development'], pricing:'Open Source', platforms:['Web','macOS','Windows','Linux'], interfaces:['Website','Self-hosted','API'], level:['Intermediate','Advanced'], bestFor:'Workflow automation and connecting AI services, APIs and business systems.', capabilities:['Automation','Integrations','AI workflows','Self-hosting'], limitations:'Self-hosting requires infrastructure knowledge and secure credential handling.', local:true, api:true, openSource:true, website:'https://n8n.io/', docs:'https://docs.n8n.io/', install:'self-hosted', ease:3, features:5, integration:5, docsScore:5 },
  { id:'zapier', name:'Zapier', provider:'Zapier', category:['Automation','Business','Productivity'], pricing:'Freemium', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate'], bestFor:'No-code automation across many SaaS products.', capabilities:['Automation','App integrations','AI workflows','Triggers/actions'], limitations:'Complex or high-volume automation may require paid plans.', local:false, api:false, openSource:false, website:'https://zapier.com/', install:'browser', ease:5, features:4, integration:5, docsScore:4 },
  { id:'gamma', name:'Gamma', provider:'Gamma', category:['Presentations','Writing','Documentation'], pricing:'Freemium', platforms:['Web'], interfaces:['Website'], level:['Beginner','Intermediate'], bestFor:'Fast AI-assisted presentations, documents and visual narratives.', capabilities:['Presentations','Docs','AI generation','Templates'], limitations:'Export and advanced generation capabilities can be plan-dependent.', local:false, api:false, openSource:false, website:'https://gamma.app/', install:'browser', ease:5, features:4, integration:3, docsScore:3 },
];

const goals = ['Build Website','Build Mobile App','Write Code','Debug Code','Build Backend','Design UI','Generate Images','Generate Video','Generate Audio','Research','Learn Programming','Analyze Data','Build AI Agent','Automate Tasks','Build API','Deploy Project','Create Presentation','Create Documentation','Other'];
const budgetOptions = ['Any','Free Only','Freemium','Paid','Open Source'];
const osOptions = ['Browser Only','macOS','Windows','Linux','Android','iOS'];
const interfaceOptions = ['No Preference','Website','Desktop App','Mobile App','VS Code Extension','CLI','API'];
const levelOptions = ['Beginner','Intermediate','Advanced'];

const categoryMatch: Record<string,string[]> = {
  'Build Website':['Website development','Coding','Frontend development','Full-stack development','UI/UX'],
  'Build Mobile App':['Coding','Full-stack development','UI/UX'],
  'Write Code':['Coding'], 'Debug Code':['Debugging','Coding'], 'Build Backend':['Backend development','Database development'],
  'Design UI':['UI/UX','Design'], 'Generate Images':['Image generation','Graphic design'], 'Generate Video':['Video generation','Video editing'],
  'Generate Audio':['Audio generation','Text-to-speech','Voice'], Research:['Research','Web search'], 'Learn Programming':['Education','Coding'],
  'Analyze Data':['Data'], 'Build AI Agent':['AI agents','Automation'], 'Automate Tasks':['Automation'], 'Build API':['API development','Backend development'],
  'Deploy Project':['Deployment'], 'Create Presentation':['Presentations'], 'Create Documentation':['Documentation','Writing'], Other:[],
};

function budgetMatch(tool: AITool, budget: string) {
  if (budget === 'Any') return 1;
  if (budget === 'Free Only') return tool.pricing === 'Free' || tool.pricing === 'Open Source' ? 1 : 0;
  if (budget === 'Freemium') return tool.pricing === 'Freemium' ? 1 : 0;
  if (budget === 'Paid') return tool.pricing === 'Paid' || tool.pricing === 'Freemium' ? 1 : 0.7;
  if (budget === 'Open Source') return tool.openSource ? 1 : 0;
  return 1;
}

function toolScore(tool: AITool, goal: string, budget: string, level: string, os: string, preferredInterface: string) {
  const wanted = categoryMatch[goal] || [];
  const task = wanted.length === 0 ? 0.8 : Math.min(1, tool.category.filter((c)=>wanted.includes(c)).length / Math.max(1, Math.min(2,wanted.length)));
  const budgetFit = budgetMatch(tool,budget);
  const ease = tool.ease / 5;
  const features = tool.features / 5;
  const platform = os === 'Browser Only' ? (tool.platforms.includes('Web') ? 1 : 0) : (tool.platforms.includes(os) || tool.platforms.includes('Web') ? 1 : 0);
  const integration = tool.integration / 5;
  const docs = tool.docsScore / 5;
  const interfaceFit = preferredInterface === 'No Preference' ? 1 : tool.interfaces.includes(preferredInterface) ? 1 : 0.65;
  const levelFit = tool.level.includes(level as Level) ? 1 : 0.65;
  return Math.round(100 * ((task*.30)+(budgetFit*.20)+(ease*.15*levelFit)+(features*.15)+(platform*.10*interfaceFit)+(integration*.05)+(docs*.05)));
}

export const AIToolsAdvisorScreen: React.FC<AIToolsAdvisorScreenProps> = ({ project }) => {
  const { user } = useAuth();
  const [tab,setTab] = useState<Tab>('discover');
  const [goal,setGoal] = useState('Build Website');
  const [budget,setBudget] = useState('Any');
  const [level,setLevel] = useState('Beginner');
  const [os,setOs] = useState('Browser Only');
  const [preferredInterface,setPreferredInterface] = useState('No Preference');
  const [query,setQuery] = useState(() => {
    try {
      const prefilled = storage.getItem('devmentor_ai_tool_prefill') || '';
      storage.removeItem('devmentor_ai_tool_prefill');
      return prefilled;
    } catch {
      return '';
    }
  });
  const [runLocal,setRunLocal] = useState(false);
  const [selectedId,setSelectedId] = useState(() => {
    const normalized = query.toLowerCase();
    if (normalized.includes('firebase')) return 'firebase';
    if (normalized.includes('mentor') || normalized.includes('gemini')) return 'gemini';
    if (normalized.includes('cursor')) return 'cursor';
    return 'cursor';
  });
  const [compareIds,setCompareIds] = useState<string[]>([]);
  const [favorites,setFavorites] = useState<string[]>(()=>{ try{const value=JSON.parse(storage.getItem('devmentor_ai_toolkit')||'[]');return Array.isArray(value)?value.filter((id:unknown)=>typeof id==='string'):[]}catch{return []} });
  const [recent,setRecent] = useState<string[]>(()=>{ try{const value=JSON.parse(storage.getItem('devmentor_ai_recent')||'[]');return Array.isArray(value)?value.filter((id:unknown)=>typeof id==='string'):[]}catch{return []} });
  const [stackPrompt,setStackPrompt] = useState(`I want to build ${project.title}: ${project.appIdea}`);
  const [stackAnswer,setStackAnswer] = useState('');
  const [stackLoading,setStackLoading] = useState(false);

  const ranked = useMemo(()=>TOOLS.map(tool=>({...tool,score:toolScore(tool,goal,budget,level,os,preferredInterface)})).filter(tool=>{
    const text=`${tool.name} ${tool.provider} ${tool.category.join(' ')} ${tool.bestFor} ${tool.capabilities.join(' ')}`.toLowerCase();
    const matchesQuery=!query.trim()||text.includes(query.toLowerCase());
    const matchesBudget=budget==='Any'||budgetMatch(tool,budget)>0;
    const matchesLocal=!runLocal||tool.local;
    return matchesQuery&&matchesBudget&&matchesLocal;
  }).sort((a,b)=>b.score-a.score),[goal,budget,level,os,preferredInterface,query,runLocal]);

  const activeTool = TOOLS.find(t=>t.id===selectedId) || ranked[0] || TOOLS[0];
  const compared = compareIds.map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean) as AITool[];

  const openTool = (id:string) => {
    setSelectedId(id);
    const next=[id,...recent.filter(x=>x!==id)].slice(0,8);
    setRecent(next); storage.setItem('devmentor_ai_recent',JSON.stringify(next));
  };
  const toggleFavorite=(id:string)=>{
    const next=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];
    setFavorites(next); storage.setItem('devmentor_ai_toolkit',JSON.stringify(next));
  };
  const toggleCompare=(id:string)=>setCompareIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<5?[...prev,id]:prev);

  const askGeminiForStack = async () => {
    if(!stackPrompt.trim()) return;
    setStackLoading(true); setStackAnswer('');
    try {
      const token = user && typeof user.getIdToken==='function' ? await user.getIdToken() : null;
      const response = await fetch('/api/project-assistant',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({
        message:`You are Dev AI Mentor, a neutral global AI-tool recommendation engine. Do not favor Google, OpenAI, Anthropic or any provider. Recommend 3–7 highly relevant tools for this request: ${stackPrompt}. Preferences: budget=${budget}, experience=${level}, OS=${os}, interface=${preferredInterface}, local-only=${runLocal}. Create a practical AI stack by stage. For every recommendation include provider, best use, pricing class only if confidently known, platform fit, why it fits, limitation, free alternative when appropriate, and whether current pricing/availability needs verification. Never invent pricing, URLs, install commands, APIs or features. If uncertain say “Current information needs verification.” End with one recommended stack for this user.`,
        project, copilotMode:'guided', contextPage:'Dev AI Mentor · Build My AI Stack', conversation:[]
      })});
      const data=await response.json();
      if(!response.ok||!data.success) throw new Error(data.error||'Recommendation request failed.');
      setStackAnswer(data.answer||'No recommendation returned.');
    } catch(error:any){ setStackAnswer(userFacingError(error,'Mentor AI could not provide recommendations. Please retry.')); }
    finally{ setStackLoading(false); }
  };

  const setupGuide = (tool:AITool) => {
    if(tool.install==='browser') return ['Installation: not required.','Open the official website.','Create or sign into your account.','Choose the feature you need and start with a small test task.'];
    if(tool.install==='extension') return ['Open the tool’s official website or official marketplace listing.','Install only the official extension for your editor.','Sign in if required.','Open a test repository and verify the extension is active before granting broader access.'];
    if(tool.install==='self-hosted') return ['Open the official documentation first.','Choose the supported cloud or self-hosted method for your operating system.','Follow the official install command exactly; DevMentor does not invent commands.','Store credentials in server-side environment variables or a secret manager.'];
    return [`Open ${tool.name}’s official website.`,`Choose the official download for ${os==='Browser Only'?'your operating system':os}.`,'Install the signed application using the vendor instructions.','Launch it, sign in if required, and test it with a small non-sensitive project first.'];
  };

  return (
    <div className="max-w-7xl mx-auto pb-16 space-y-5">
      <header className="rounded-[30px] p-6 sm:p-8 border border-cyan-400/15 bg-[radial-gradient(circle_at_82%_20%,rgba(34,211,238,.12),transparent_30%),linear-gradient(135deg,rgba(30,27,75,.72),rgba(2,6,23,.96))] relative overflow-hidden">
        <div className="relative z-10 grid lg:grid-cols-[1fr_auto] gap-6 items-end">
          <div><div className="text-[10px] uppercase tracking-[.25em] text-cyan-300">DEV AI MENTOR · GLOBAL TOOL INTELLIGENCE</div><h1 className="text-3xl sm:text-4xl font-bold text-white mt-2">Find the best AI tool for the exact job.</h1><p className="text-xs text-slate-400 mt-3 max-w-3xl leading-6">Global recommendations across coding, design, research, media, automation, backend, local AI and more. Rankings adapt to task, budget, skill level, operating system and preferred interface.</p></div>
          <div className="rounded-2xl border border-amber-400/15 bg-amber-500/5 p-4 max-w-[260px]"><div className="flex items-center gap-2 text-[10px] font-semibold text-amber-200"><Clock3 className="w-4 h-4"/> CURRENT-INFO SAFETY</div><p className="text-[9px] text-slate-500 mt-2 leading-4">Seed metadata is a starting point, not a live pricing feed. Exact pricing, quotas, model names and download details should be verified from official sources before purchase or installation.</p></div>
        </div>
      </header>

      <nav className="glass-panel rounded-2xl p-2 flex flex-wrap gap-2">{[
        ['discover','Discover',Search],['compare','Compare',Scale],['toolkit','My AI Toolkit',Heart],['stack','Build My AI Stack',Workflow]
      ].map(([id,label,Icon]:any)=><button key={id} onClick={()=>setTab(id)} className={`px-3 py-2 rounded-xl text-[10px] font-semibold flex items-center gap-2 ${tab===id?'bg-cyan-500/10 border border-cyan-400/20 text-cyan-100':'border border-white/5 text-slate-500'}`}><Icon className="w-3.5 h-3.5"/>{label}</button>)}</nav>

      {tab==='discover' && <>
        <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-white"><SlidersHorizontal className="w-4 h-4 text-cyan-300"/> Recommendation preferences</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Select label="What do you want to do?" value={goal} onChange={setGoal} options={goals}/>
            <Select label="Experience" value={level} onChange={setLevel} options={levelOptions}/>
            <Select label="Budget" value={budget} onChange={setBudget} options={budgetOptions}/>
            <Select label="Operating system" value={os} onChange={setOs} options={osOptions}/>
            <Select label="Interface" value={preferredInterface} onChange={setPreferredInterface} options={interfaceOptions}/>
          </div>
          <div className="flex flex-col sm:flex-row gap-3"><div className="relative flex-1"><Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search AI tools: coding, backend, offline, presentation…" className="w-full h-11 rounded-xl bg-black/20 border border-white/7 pl-10 pr-3 text-xs text-white"/></div><button onClick={()=>setRunLocal(v=>!v)} className={`h-11 px-4 rounded-xl border text-[10px] font-semibold flex items-center gap-2 ${runLocal?'bg-emerald-500/10 border-emerald-400/20 text-emerald-100':'border-white/7 text-slate-400'}`}><Laptop className="w-4 h-4"/> Run Locally</button></div>
        </section>

        <div className="grid lg:grid-cols-[1fr_390px] gap-5">
          <section className="space-y-3">
            <div className="flex items-center justify-between"><div><h2 className="text-sm font-bold text-white">Ranked recommendations</h2><p className="text-[10px] text-slate-600 mt-1">Showing the strongest matches first, not alphabetically.</p></div><span className="text-[10px] text-slate-600">{ranked.length} matches</span></div>
            {ranked.slice(0,12).map((tool,index)=> <button key={tool.id} onClick={()=>openTool(tool.id)} className={`w-full text-left rounded-2xl p-4 border ${selectedId===tool.id?'bg-cyan-500/7 border-cyan-400/25':'bg-black/15 border-white/5 hover:border-white/10'}`}>
              <div className="flex items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-white">{tool.name}</span><span className="text-[9px] text-slate-600">{tool.provider}</span>{index===0&&<span className="text-[9px] text-amber-300">🥇 Best match</span>}</div><p className="text-[11px] text-slate-500 mt-2 leading-5">{tool.bestFor}</p></div><div className="text-right shrink-0"><div className="text-lg font-bold text-cyan-200">{tool.score}%</div><div className="text-[8px] uppercase text-slate-700">match</div></div></div>
              <div className="flex flex-wrap gap-1.5 mt-3">{tool.category.slice(0,3).map(c=><span key={c} className="px-2 py-1 rounded-lg bg-white/[.03] text-[8px] text-slate-500">{c}</span>)}<span className="px-2 py-1 rounded-lg bg-violet-500/7 text-[8px] text-violet-300">{tool.pricing}</span>{tool.local&&<span className="px-2 py-1 rounded-lg bg-emerald-500/7 text-[8px] text-emerald-300">Local</span>}</div>
            </button>)}
          </section>

          <aside className="glass-panel rounded-3xl p-5 h-fit lg:sticky lg:top-24">
            <div className="flex items-start justify-between gap-3"><div><div className="text-[9px] uppercase tracking-wider text-cyan-300">TOOL DETAIL</div><h2 className="text-2xl font-bold text-white mt-1">{activeTool.name}</h2><p className="text-[10px] text-slate-600">{activeTool.provider}</p></div><button onClick={()=>toggleFavorite(activeTool.id)} className="w-10 h-10 rounded-xl border border-white/7 grid place-items-center">{favorites.includes(activeTool.id)?<Heart className="w-4 h-4 text-rose-300 fill-rose-300"/>:<HeartOff className="w-4 h-4 text-slate-600"/>}</button></div>
            <div className="grid grid-cols-2 gap-2 mt-4 text-[9px]"><Meta label="Pricing" value={activeTool.pricing}/><Meta label="API" value={activeTool.api?'Available':'Not listed'}/><Meta label="Open source" value={activeTool.openSource?'Yes':'No'}/><Meta label="Local" value={activeTool.local?'Yes':'Cloud / web'}/></div>
            <p className="text-xs text-slate-400 mt-4 leading-6">{activeTool.bestFor}</p>
            <div className="mt-4"><div className="text-[10px] font-semibold text-white">Best features</div><div className="space-y-1.5 mt-2">{activeTool.capabilities.map(x=><div key={x} className="flex gap-2 text-[10px] text-slate-400"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0"/>{x}</div>)}</div></div>
            <div className="mt-4 p-3 rounded-xl bg-amber-500/5 border border-amber-400/10"><div className="text-[9px] font-semibold text-amber-200">LIMITATION</div><p className="text-[10px] text-slate-500 mt-1 leading-5">{activeTool.limitations}</p></div>
            <div className="mt-4"><div className="text-[10px] font-semibold text-white flex items-center gap-1.5"><Wrench className="w-3.5 h-3.5 text-violet-300"/> Download & setup</div><div className="space-y-2 mt-2">{setupGuide(activeTool).map((x,i)=><div key={x} className="flex gap-2 text-[10px] text-slate-500"><span className="text-slate-700">{i+1}.</span><span>{x}</span></div>)}</div></div>
            <div className="grid grid-cols-2 gap-2 mt-5"><a href={activeTool.website} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-400/20 text-[10px] text-cyan-100 flex items-center justify-center gap-1.5"><ExternalLink className="w-3.5 h-3.5"/> Official site</a><button onClick={()=>toggleCompare(activeTool.id)} className="px-3 py-2 rounded-xl border border-white/7 text-[10px] text-slate-300 flex items-center justify-center gap-1.5"><Scale className="w-3.5 h-3.5"/>{compareIds.includes(activeTool.id)?'Remove compare':'Compare'}</button></div>
            <div className="mt-4 text-[9px] text-slate-700 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5"/> Exact pricing/limits: verify on official site before purchase.</div>
          </aside>
        </div>

        {recent.length>0&&<section className="glass-panel rounded-2xl p-4"><div className="text-[10px] font-semibold text-white">Recently viewed</div><div className="flex flex-wrap gap-2 mt-3">{recent.map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean).map((t:any)=><button key={t.id} onClick={()=>openTool(t.id)} className="px-3 py-2 rounded-xl border border-white/5 text-[10px] text-slate-400">{t.name}</button>)}</div></section>}
      </>}

      {tab==='compare' && <section className="space-y-4"><div className="glass-panel rounded-3xl p-5"><div className="flex items-center gap-2 text-sm font-bold text-white"><Scale className="w-5 h-5 text-cyan-300"/> Compare Tools</div><p className="text-xs text-slate-500 mt-2">Select up to five tools from Discover. Comparison focuses on practical fit rather than giving every tool the same rating.</p></div>{compared.length<2?<div className="glass-panel rounded-3xl p-10 text-center text-xs text-slate-500">Choose at least two tools in Discover, then return here.</div>:<div className="overflow-x-auto rounded-2xl border border-white/7"><table className="min-w-[760px] w-full text-xs"><thead className="bg-slate-950"><tr><th className="text-left p-3 text-slate-500">Feature</th>{compared.map(t=><th key={t.id} className="text-left p-3 text-white">{t.name}</th>)}</tr></thead><tbody className="divide-y divide-white/5">{[
        ['Pricing',(t:AITool)=>t.pricing],['Best use',(t:AITool)=>t.bestFor],['Platforms',(t:AITool)=>t.platforms.join(', ')],['Interface',(t:AITool)=>t.interfaces.join(', ')],['API',(t:AITool)=>t.api?'Yes':'No / not listed'],['Local AI',(t:AITool)=>t.local?'Yes':'No'],['Open source',(t:AITool)=>t.openSource?'Yes':'No'],['Beginner friendly',(t:AITool)=>t.level.includes('Beginner')?'Yes':'More technical']
        ].map(([label,getter]:any)=><tr key={label}><td className="p-3 text-slate-600 font-semibold">{label}</td>{compared.map(t=><td key={t.id} className="p-3 text-slate-300 align-top max-w-[260px]">{getter(t)}</td>)}</tr>)}</tbody></table></div>}</section>}

      {tab==='toolkit' && <section className="space-y-4"><div className="rounded-3xl p-6 border border-rose-400/12 bg-rose-500/[.03]"><div className="flex items-center gap-2 text-sm font-bold text-white"><Heart className="w-5 h-5 text-rose-300"/> My AI Toolkit</div><p className="text-xs text-slate-500 mt-2">Saved tools stay on this device so you can build your own coding, design, research and automation toolkit.</p></div><div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{favorites.length===0?<div className="md:col-span-2 xl:col-span-3 glass-panel rounded-3xl p-10 text-center text-xs text-slate-500">No saved tools yet. Open Discover and tap the heart on useful tools.</div>:favorites.map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean).map((t:any)=><div key={t.id} className="spatial-card rounded-2xl p-5"><div className="flex items-center justify-between"><div><div className="text-sm font-bold text-white">{t.name}</div><div className="text-[9px] text-slate-600">{t.provider}</div></div><button onClick={()=>toggleFavorite(t.id)}><Heart className="w-4 h-4 text-rose-300 fill-rose-300"/></button></div><p className="text-[11px] text-slate-500 mt-3 leading-5">{t.bestFor}</p><button onClick={()=>{openTool(t.id);setTab('discover')}} className="mt-4 text-[10px] text-cyan-300">Open tool detail →</button></div>)}</div></section>}

      {tab==='stack' && <section className="rounded-3xl p-6 border border-violet-400/15 bg-[radial-gradient(circle_at_90%_10%,rgba(124,58,237,.12),transparent_30%),rgba(2,6,23,.78)]"><div className="flex items-center gap-2 text-sm font-bold text-white"><Boxes className="w-5 h-5 text-violet-300"/> Build My AI Stack</div><p className="text-xs text-slate-500 mt-2 max-w-3xl leading-6">Describe a project. Mentor AI will choose a small set of tools for planning, coding, UI, backend, AI, testing and deployment using your selected budget/device preferences. It is instructed not to invent pricing, download commands or capabilities.</p><textarea value={stackPrompt} onChange={(e)=>setStackPrompt(e.target.value)} className="mt-4 w-full min-h-[120px] rounded-2xl bg-black/25 border border-white/7 p-4 text-xs text-white"/><div className="flex flex-wrap gap-2 mt-3 text-[9px] text-slate-600"><span>Budget: {budget}</span><span>•</span><span>Level: {level}</span><span>•</span><span>OS: {os}</span><span>•</span><span>{runLocal?'Local tools preferred':'Cloud + local allowed'}</span></div><button onClick={askGeminiForStack} disabled={stackLoading||!stackPrompt.trim()} className="mt-4 px-4 py-2.5 rounded-xl bg-violet-600 text-xs font-semibold text-white disabled:opacity-40 flex items-center gap-2"><Send className="w-4 h-4"/> Build My Stack</button><div className="mt-5 min-h-[320px] rounded-2xl bg-black/20 border border-white/5 p-5 whitespace-pre-wrap text-xs leading-6 text-slate-300">{stackLoading?'Dev AI Mentor is ranking tools for your project…':stackAnswer||'Your personalized AI stack will appear here.'}</div><div className="mt-4 flex items-start gap-2 text-[9px] text-slate-700"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0"/> Keep API keys in server-side environment variables or secret managers. Never paste production secrets into public frontend code.</div></section>}
    </div>
  );
};

const Select: React.FC<{label:string;value:string;onChange:(value:string)=>void;options:string[]}> = ({label,value,onChange,options}) => <label className="block"><span className="text-[9px] uppercase tracking-wider text-slate-600">{label}</span><select value={value} onChange={(e)=>onChange(e.target.value)} className="mt-1.5 w-full h-10 rounded-xl bg-slate-950 border border-white/7 px-3 text-[10px] text-slate-300">{options.map(o=><option key={o}>{o}</option>)}</select></label>;

const Meta: React.FC<{label:string;value:string}> = ({label,value}) => <div className="rounded-xl bg-black/20 border border-white/5 p-2.5"><div className="text-slate-700">{label}</div><div className="text-slate-300 mt-1 font-semibold">{value}</div></div>;
