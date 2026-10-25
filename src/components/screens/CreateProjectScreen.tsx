import { userFacingError } from '../../utils/userFacingError';
import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Compass,
  CreditCard,
  Database,
  ImagePlus,
  Link,
  ListChecks,
  Lock,
  Palette,
  RefreshCw,
  Sparkles,
  Target,
  Upload,
  WandSparkles,
  X,
  Zap,
} from 'lucide-react';
import { ExperienceLevel, Project, ScreenId, TargetPlatform, TechStackPreference } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { generateCustomBlueprint, transformGeminiResponseToBlueprint } from '../../utils/blueprintGenerator';
import { specializeProject } from '../../utils/projectSpecializer';
import { useAuth } from '../../firebase/authContext';
import { createProjectWithBlueprint } from '../../firebase/firestoreService';
import { createProjectId } from '../../utils/clientId';

interface CreateProjectScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onProjectCreated: (newProject: Project) => void;
}

const inputClass = 'w-full px-3.5 py-3 text-xs bg-black/20 border border-white/8 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10 transition-all';
const sectionClass = 'glass-panel rounded-3xl p-5 sm:p-6 border border-white/5';

export const CreateProjectScreen: React.FC<CreateProjectScreenProps> = ({ onNavigate, onProjectCreated }) => {
  const { user } = useAuth();
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [appIdea, setAppIdea] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [targetUsers, setTargetUsers] = useState('');
  const [mustHaveFeatures, setMustHaveFeatures] = useState('');
  const [dataRequirements, setDataRequirements] = useState('');
  const [frontendRequirements, setFrontendRequirements] = useState('');
  const [backendRequirements, setBackendRequirements] = useState('');
  const [databaseRequirements, setDatabaseRequirements] = useState('');
  const [aiRequirements, setAiRequirements] = useState('');
  const [paymentRequirements, setPaymentRequirements] = useState('');
  const [realtimeRequirements, setRealtimeRequirements] = useState('');
  const [deploymentRequirements, setDeploymentRequirements] = useState('');
  const [securityRequirements, setSecurityRequirements] = useState('');
  const [designStyle, setDesignStyle] = useState('Futuristic 3D, premium dark UI, glassmorphism, easy to understand');
  const [colorPreference, setColorPreference] = useState('Dark graphite with electric violet and cyan accents');
  const [inspiration, setInspiration] = useState('');
  const [deadline, setDeadline] = useState('');
  const [uiReferenceImage, setUiReferenceImage] = useState<string | undefined>();
  const [uiReferenceName, setUiReferenceName] = useState('');

  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('junior_coder');
  const [targetPlatform, setTargetPlatform] = useState<TargetPlatform>('fullstack_saas');
  const [techStack, setTechStack] = useState<TechStackPreference>('react_vite_tailwind');
  const [needsLogin, setNeedsLogin] = useState(true);
  const [needsAI, setNeedsAI] = useState(true);
  const [needsPayments, setNeedsPayments] = useState(false);
  const [needsRealtime, setNeedsRealtime] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [stepMessage, setStepMessage] = useState('');
  const [generationError, setGenerationError] = useState<string | null>(null);


  const completeness = useMemo(() => {
    const values = [title, appIdea, problemStatement, targetUsers, mustHaveFeatures, dataRequirements, frontendRequirements, backendRequirements, databaseRequirements, securityRequirements, deploymentRequirements];
    const filled = values.filter((value) => value.trim()).length;
    return Math.round((filled / values.length) * 100);
  }, [title, appIdea, problemStatement, targetUsers, mustHaveFeatures, dataRequirements, frontendRequirements, backendRequirements, databaseRequirements, securityRequirements, deploymentRequirements]);


  const handleReferenceImage = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setGenerationError('Please upload a PNG, JPG, or WebP UI reference image.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setGenerationError('UI reference image must be smaller than 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setUiReferenceImage(String(reader.result));
      setUiReferenceName(file.name);
      setGenerationError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!appIdea.trim()) return;

    setIsGenerating(true);
    setGenerationError(null);
    setStepMessage('1. Reading your project brief and UI requirements...');

    try {
      setStepMessage('2. Sending the authenticated project brief to Mentor AI...');

      const requestBody = JSON.stringify({
        idea: appIdea.trim(),
        title: title.trim() || undefined,
        experienceLevel,
        targetPlatform,
        techStack,
        needsLogin,
        needsAI,
        needsPayments,
        needsRealtime,
        targetUsers: targetUsers.trim(),
        problemStatement: problemStatement.trim(),
        mustHaveFeatures: mustHaveFeatures.trim(),
        dataRequirements: dataRequirements.trim(),
        frontendRequirements: frontendRequirements.trim(),
        backendRequirements: backendRequirements.trim(),
        databaseRequirements: databaseRequirements.trim(),
        aiRequirements: aiRequirements.trim(),
        paymentRequirements: paymentRequirements.trim(),
        realtimeRequirements: realtimeRequirements.trim(),
        deploymentRequirements: deploymentRequirements.trim(),
        securityRequirements: securityRequirements.trim(),
        designStyle: designStyle.trim(),
        colorPreference: colorPreference.trim(),
        inspiration: inspiration.trim(),
        deadline: deadline.trim(),
        uiReferenceImage,
      });

      const makeRequest = async (forceRefresh = false) => {
        const token = user && typeof user.getIdToken === 'function' ? await user.getIdToken(forceRefresh) : null;
        return fetch('/api/generate-blueprint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: requestBody,
        });
      };

      setStepMessage(uiReferenceImage ? '3. Mentor AI is generating the blueprint and analyzing the UI reference...' : '3. Mentor AI is generating the project-specific blueprint...');
      let response = await makeRequest(false);
      if (response.status === 401 && user) { setStepMessage('Refreshing your secure session and retrying the blueprint request...'); response = await makeRequest(true); }

      const data = await response.json().catch(() => ({}));
      let fullProject: Project;

      if (response.ok && data.success && data.blueprint) {
        setStepMessage('4. Validating the generated blueprint and preparing your guided workspace...');
        const generatedBlueprint = transformGeminiResponseToBlueprint(data.blueprint, {
          title: title.trim() || data.blueprint.projectName || 'My Application Blueprint',
          idea: appIdea.trim(),
          experienceLevel,
          targetPlatform,
          techStackPreference: techStack,
        });

        const rawProject: Project = {
          id: createProjectId(),
          ownerId: user?.uid || 'guest',
          title: data.blueprint.projectName || title || 'My Application Blueprint',
          appIdea: appIdea.trim(),
          appType: targetPlatform,
          skillLevel: experienceLevel,
          needsLogin,
          needsAI,
          needsPayments,
          needsRealtime,
          experienceLevel,
          targetPlatform,
          techStackPreference: techStack,
          createdAt: new Date().toISOString(),
          blueprint: generatedBlueprint,
        };
        fullProject = specializeProject(rawProject);
      } else if (response.status >= 500) {
        // Project creation must not be blocked by a temporary Mentor AI outage.
        // Build a genuine local blueprint from DevMentor's deterministic generator,
        // preserve the user's core project settings, and save it through the same
        // Firestore path. The blueprint note is explicit that live AI enrichment
        // was unavailable so the UI never pretends the model succeeded.
        setStepMessage('4. Mentor AI is temporarily unavailable. Building a reliable DevMentor fallback blueprint...');
        const fallback = generateCustomBlueprint(
          title.trim() || 'My Application Blueprint',
          appIdea.trim(),
          experienceLevel,
          targetPlatform,
          techStack,
        );
        const brief = [problemStatement.trim(), mustHaveFeatures.trim()].filter(Boolean).join(' · ');
        fallback.blueprint.overview = {
          ...fallback.blueprint.overview,
          summary: brief ? `${fallback.blueprint.overview.summary} Project brief: ${brief}` : fallback.blueprint.overview.summary,
          mentorNoteForBeginner: `Live Mentor AI enrichment was temporarily unavailable when this project was created. DevMentor generated this structured fallback blueprint so you can keep building now. You can use Mentor AI later to review and improve individual sections. ${fallback.blueprint.overview.mentorNoteForBeginner || ''}`.trim(),
        };
        fullProject = specializeProject({
          ...fallback,
          id: createProjectId(),
          ownerId: user?.uid || 'guest',
          title: title.trim() || fallback.title,
          appIdea: appIdea.trim(),
          appType: targetPlatform,
          skillLevel: experienceLevel,
          needsLogin,
          needsAI,
          needsPayments,
          needsRealtime,
          experienceLevel,
          targetPlatform,
          techStackPreference: techStack,
          createdAt: new Date().toISOString(),
        });
      } else {
        throw new Error(data.error || 'Mentor AI server returned an error.');
      }

      if (user?.uid) {
        setStepMessage('5. Saving your project securely to Cloud Firestore...');
        await createProjectWithBlueprint(user.uid, fullProject);
        // Notification creation is a trusted backend side effect. If it fails, the
        // successfully-created project must still open normally.
        try {
          const token = await user.getIdToken();
          await fetch('/api/notifications/project-created', {
            method:'POST',
            headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
            body:JSON.stringify({projectId:fullProject.id}),
          });
        } catch (notificationError) {
          console.warn('Project saved, but its optional notification could not be created:', notificationError);
        }
      }

      onProjectCreated(fullProject);
      onNavigate('build_guide');
    } catch (err: any) {
      console.error('Mentor AI generation error:', err);
      setGenerationError(userFacingError(err, 'Mentor AI could not create the project. Check the server AI configuration and retry.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const featureCards = [
    [needsLogin, setNeedsLogin, Lock, 'User Accounts', 'Login, protected pages, user-owned data'],
    [needsAI, setNeedsAI, DevMentorLogoIcon, 'Mentor AI', 'Copilot, generation, analysis, personalization'],
    [needsRealtime, setNeedsRealtime, Zap, 'Real-Time Updates', 'Live dashboards, listeners, collaboration'],
    [needsPayments, setNeedsPayments, CreditCard, 'Payments', 'Checkout, plans, billing, webhooks'],
  ] as const;

  return (
    <div className="w-full min-h-[calc(100vh-3.5rem)] px-4 py-8 sm:px-6 md:px-10 relative overflow-hidden">
      <div className="absolute -top-40 right-0 w-[520px] h-[520px] rounded-full bg-violet-600/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 -left-40 w-[420px] h-[420px] rounded-full bg-cyan-500/7 blur-3xl pointer-events-none" />

      <div className="w-full max-w-6xl mx-auto relative z-10">
        <header className="glass-panel rounded-3xl p-6 sm:p-8 mb-5 overflow-hidden relative">
          <div className="absolute right-8 top-8 hidden md:grid w-24 h-24 rounded-3xl border border-violet-400/15 bg-violet-500/5 place-items-center rotate-6 shadow-[0_24px_70px_rgba(124,58,237,.16)]">
            <WandSparkles className="w-10 h-10 text-violet-200" />
          </div>
          <div className="max-w-3xl">
            <div className="holo-label rounded-full px-3 py-1.5 text-[10px] font-semibold w-fit"><Compass className="w-3.5 h-3.5" /> MENTOR AI PROJECT ARCHITECT</div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-4">Tell DevMentor what you want to <span className="gradient-text">build</span>.</h1>
            <p className="text-sm text-slate-400 mt-3 leading-7 max-w-2xl">You do not need to know the technical architecture. Answer these questions in simple language. Mentor AI will turn your brief into pages, features, database structure, security guidance, UI direction, roadmap, testing, and deployment steps.</p>
          </div>
          <div className="mt-6 max-w-2xl">
            <div className="flex items-center justify-between text-[10px] text-slate-500"><span>Project brief completeness</span><span className="font-mono text-violet-200">{completeness}%</span></div>
            <div className="h-1.5 rounded-full bg-black/30 overflow-hidden mt-2"><div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all" style={{ width: `${completeness}%` }} /></div>
          </div>
        </header>

        <div className="grid lg:grid-cols-[1fr_310px] gap-5 items-start">
          <form onSubmit={handleGenerate} className="space-y-5">
            <section className={sectionClass}>
              <div className="flex items-start gap-3 mb-5"><div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-400/15 grid place-items-center"><Target className="w-5 h-5 text-violet-200" /></div><div><div className="text-sm font-bold text-white">1. Project idea & problem</div><p className="text-[11px] text-slate-500 mt-1">Tell Mentor AI what you want to create and why it should exist.</p></div></div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Project name" helper="A short memorable name"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. DevMentor AI" className={inputClass} /></Field>
                <Field label="Who will use it?" helper="Be specific about your users"><input value={targetUsers} onChange={(e) => setTargetUsers(e.target.value)} placeholder="Students, developers, admins..." className={inputClass} /></Field>
              </div>
              <div className="mt-4"><Field label="What do you want to build? *" helper="Explain it like you would explain the idea to a teammate"><textarea required rows={4} value={appIdea} onChange={(e) => setAppIdea(e.target.value)} placeholder="Example: I want a platform that teaches coding, gives practice problems, helps build projects with AI, and checks GitHub repositories for security..." className={inputClass} /></Field></div>
              <div className="mt-4"><Field label="What problem does it solve?" helper="Why would someone need this product?"><textarea rows={3} value={problemStatement} onChange={(e) => setProblemStatement(e.target.value)} placeholder="Example: Beginners receive technical answers but still do not know exactly what to click, type, or do next." className={inputClass} /></Field></div>
            </section>

            <section className={sectionClass}>
              <div className="flex items-start gap-3 mb-5"><div className="w-10 h-10 rounded-xl bg-cyan-500/8 border border-cyan-400/15 grid place-items-center"><ListChecks className="w-5 h-5 text-cyan-200" /></div><div><div className="text-sm font-bold text-white">2. Features & data</div><p className="text-[11px] text-slate-500 mt-1">Tell Mentor AI what must work in the first useful version.</p></div></div>
              <Field label="Must-have features" helper="Separate features with commas or write a short list"><textarea rows={4} value={mustHaveFeatures} onChange={(e) => setMustHaveFeatures(e.target.value)} placeholder="Login, dashboard, AI copilot, courses, coding editor, GitHub scan, notifications..." className={inputClass} /></Field>
              <div className="mt-4"><Field label="What data or content will the app store?" helper="This helps Mentor AI design the database"><textarea rows={3} value={dataRequirements} onChange={(e) => setDataRequirements(e.target.value)} placeholder="Users, projects, progress, reports, uploads..." className={inputClass} /></Field></div>
              <div className="grid sm:grid-cols-2 gap-4 mt-4">
                <Field label="Frontend requirements" helper="Screens, interactions, responsive behavior"><textarea rows={3} value={frontendRequirements} onChange={(e)=>setFrontendRequirements(e.target.value)} placeholder="Dashboard, mobile navigation, forms, charts, accessibility..." className={inputClass}/></Field>
                <Field label="Backend requirements" helper="Trusted logic, APIs, integrations"><textarea rows={3} value={backendRequirements} onChange={(e)=>setBackendRequirements(e.target.value)} placeholder="API routes, validation, scheduled jobs, third-party services..." className={inputClass}/></Field>
                <Field label="Database requirements" helper="Entities, ownership, queries, files"><textarea rows={3} value={databaseRequirements} onChange={(e)=>setDatabaseRequirements(e.target.value)} placeholder="User-owned records, relations, search, uploads, retention..." className={inputClass}/></Field>
                <Field label="Security requirements" helper="Authorization, privacy, sensitive operations"><textarea rows={3} value={securityRequirements} onChange={(e)=>setSecurityRequirements(e.target.value)} placeholder="Owner-only data, admin roles, rate limits, audit events..." className={inputClass}/></Field>
                <Field label="AI requirements" helper="Only if the product needs AI"><textarea rows={3} value={aiRequirements} onChange={(e)=>setAiRequirements(e.target.value)} placeholder="Classification, mentor chat, summaries, duplicate detection..." className={inputClass}/></Field>
                <Field label="Deployment requirements" helper="Hosting, domain, environments"><textarea rows={3} value={deploymentRequirements} onChange={(e)=>setDeploymentRequirements(e.target.value)} placeholder="Firebase Hosting, custom domain, preview environment, monitoring..." className={inputClass}/></Field>
                <Field label="Payment requirements" helper="Only if payments are required"><textarea rows={2} value={paymentRequirements} onChange={(e)=>setPaymentRequirements(e.target.value)} placeholder="Plans, one-time checkout, invoices, webhooks..." className={inputClass}/></Field>
                <Field label="Realtime requirements" helper="Only if live updates are required"><textarea rows={2} value={realtimeRequirements} onChange={(e)=>setRealtimeRequirements(e.target.value)} placeholder="Live issue status, chat, collaboration, presence..." className={inputClass}/></Field>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 mt-5">{featureCards.map(([enabled, setter, Icon, name, description]) => <label key={name} className={`p-4 rounded-2xl border cursor-pointer transition-all ${enabled ? 'bg-violet-500/8 border-violet-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,.03)]' : 'bg-black/10 border-white/5 hover:border-white/10'}`}><div className="flex items-center justify-between gap-3"><div className="flex gap-3"><Icon className={`w-4 h-4 mt-0.5 ${enabled ? 'text-violet-200' : 'text-slate-600'}`} /><div><div className="text-xs font-semibold text-slate-200">{name}</div><div className="text-[10px] text-slate-600 mt-1">{description}</div></div></div><input type="checkbox" checked={enabled} onChange={(e) => setter(e.target.checked)} /></div></label>)}</div>
            </section>

            <section className={sectionClass}>
              <div className="flex items-start gap-3 mb-5"><div className="w-10 h-10 rounded-xl bg-fuchsia-500/8 border border-fuchsia-400/15 grid place-items-center"><Palette className="w-5 h-5 text-fuchsia-200" /></div><div><div className="text-sm font-bold text-white">3. UI / UX requirements</div><p className="text-[11px] text-slate-500 mt-1">Describe how the product should feel—or upload a screenshot/mockup and Mentor AI Vision will study it.</p></div></div>
              <div className="grid sm:grid-cols-2 gap-4"><Field label="Design style" helper="Visual mood and interaction style"><input value={designStyle} onChange={(e) => setDesignStyle(e.target.value)} className={inputClass} /></Field><Field label="Colors" helper="Brand or theme preference"><input value={colorPreference} onChange={(e) => setColorPreference(e.target.value)} className={inputClass} /></Field></div>
              <div className="mt-4"><Field label="Design inspiration" helper="Apps, websites, layouts, or design ideas you like"><input value={inspiration} onChange={(e) => setInspiration(e.target.value)} placeholder="e.g. VS Code layout + Linear cleanliness + futuristic AI dashboard" className={inputClass} /></Field></div>

              <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleReferenceImage(e.target.files?.[0])} />
              <div className="mt-4 rounded-2xl border border-dashed border-violet-400/20 bg-violet-500/[.025] overflow-hidden">
                {uiReferenceImage ? <div className="p-3"><div className="relative rounded-xl bg-black/25 overflow-hidden"><img src={uiReferenceImage} alt="UI design reference" className="w-full max-h-[320px] object-contain" /><button type="button" onClick={() => { setUiReferenceImage(undefined); setUiReferenceName(''); if (imageInputRef.current) imageInputRef.current.value = ''; }} className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/70 border border-white/10 grid place-items-center text-slate-300"><X className="w-4 h-4" /></button></div><div className="flex items-center justify-between gap-3 mt-3"><div><div className="text-xs font-semibold text-white">{uiReferenceName}</div><div className="text-[10px] text-slate-500 mt-1">Mentor AI Vision will analyze layout, spacing, hierarchy, component style, and interactions.</div></div><button type="button" onClick={() => imageInputRef.current?.click()} className="px-3 py-2 rounded-xl border border-white/7 text-[10px] text-slate-300">Replace</button></div></div> : <button type="button" onClick={() => imageInputRef.current?.click()} className="w-full min-h-[170px] p-5 flex flex-col items-center justify-center text-center hover:bg-violet-500/[.035]"><div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-400/15 grid place-items-center"><ImagePlus className="w-5 h-5 text-violet-200" /></div><div className="text-sm font-semibold text-white mt-3">Add a UI design reference image</div><p className="text-[10px] text-slate-500 mt-1 max-w-md">Upload a screenshot, wireframe, Figma export, or design you like. Mentor AI will use it as inspiration—not blindly copy it.</p><div className="mt-3 text-[9px] text-slate-600 flex items-center gap-1.5"><Upload className="w-3 h-3" /> PNG, JPG or WebP · max 2.5 MB</div></button>}
              </div>
            </section>

            <section className={sectionClass}>
              <div className="flex items-start gap-3 mb-5"><div className="w-10 h-10 rounded-xl bg-emerald-500/8 border border-emerald-400/15 grid place-items-center"><Database className="w-5 h-5 text-emerald-200" /></div><div><div className="text-sm font-bold text-white">4. Technical preferences</div><p className="text-[11px] text-slate-500 mt-1">You can leave these at the defaults—Mentor AI will still explain the architecture step by step.</p></div></div>
              <div className="grid sm:grid-cols-2 gap-4"><Field label="Your coding level"><select value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)} className={inputClass}><option value="absolute_beginner">Absolute Beginner</option><option value="junior_coder">Junior Coder</option><option value="designer_switching">Designer transitioning to code</option><option value="intermediate">Intermediate</option></select></Field><Field label="Target product"><select value={targetPlatform} onChange={(e) => setTargetPlatform(e.target.value as TargetPlatform)} className={inputClass}><option value="fullstack_saas">Full-Stack SaaS</option><option value="web_app">Web App + Serverless</option><option value="mobile_first">Mobile-first Web App</option><option value="api_backend">API / Backend Service</option></select></Field></div>
              <div className="grid sm:grid-cols-2 gap-3 mt-4">{[['react_vite_tailwind','React + Vite + Tailwind','Fast, flexible, beginner-friendly'],['nextjs_supabase','Next.js + Supabase','Full-stack SSR + PostgreSQL']].map(([value,name,description]) => <label key={value} className={`p-4 rounded-2xl border cursor-pointer ${techStack===value?'bg-violet-500/8 border-violet-400/25':'bg-black/10 border-white/5'}`}><div className="flex gap-3"><input type="radio" name="stack" checked={techStack===value} onChange={() => setTechStack(value as TechStackPreference)} /><div><div className="text-xs font-semibold text-white">{name}</div><div className="text-[10px] text-slate-500 mt-1">{description}</div></div></div></label>)}</div>
              <div className="grid sm:grid-cols-2 gap-4 mt-4"><Field label="Target deadline" helper="Optional—helps Mentor AI prioritize the MVP"><input value={deadline} onChange={(e) => setDeadline(e.target.value)} placeholder="e.g. Hackathon tomorrow / 2 weeks / no rush" className={inputClass} /></Field><div className="p-4 rounded-2xl bg-cyan-500/[.035] border border-cyan-400/10"><div className="text-[10px] text-cyan-200 font-semibold flex items-center gap-2"><CalendarClock className="w-3.5 h-3.5" /> Mentor AI will prioritize scope</div><p className="text-[10px] text-slate-500 mt-2 leading-5">A short deadline produces a smaller MVP-first roadmap. More time allows stronger testing, polish, and optional features.</p></div></div>
            </section>

            {generationError && <div className="p-4 bg-rose-950/30 border border-rose-800/50 rounded-2xl"><div className="flex gap-2.5 text-xs text-rose-200"><AlertCircle className="w-4 h-4 text-rose-400 shrink-0" /><div><div className="font-semibold">Project generation needs attention</div><p className="text-[11px] text-rose-300 mt-1">{generationError}</p></div></div><div className="flex gap-2 mt-3"><button type="button" onClick={() => handleGenerate()} className="px-3 py-2 rounded-xl bg-rose-600 text-xs font-semibold text-white flex items-center gap-1.5"><RefreshCw className="w-3.5 h-3.5" /> Retry</button><button type="button" onClick={() => setGenerationError(null)} className="px-3 py-2 text-xs text-rose-300">Dismiss</button></div></div>}

            {isGenerating ? <div className="p-6 glass-panel rounded-3xl text-center"><Sparkles className="w-6 h-6 text-violet-300 animate-spin mx-auto" /><div className="text-sm font-bold text-white mt-3">Mentor AI is building your project blueprint</div><div className="text-[11px] text-violet-200 font-mono mt-2">{stepMessage}</div><div className="h-1.5 rounded-full bg-black/30 overflow-hidden mt-4 max-w-md mx-auto"><div className="h-full w-2/3 rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 animate-pulse" /></div></div> : <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-8"><button type="button" onClick={() => onNavigate('landing')} className="px-4 py-3 text-xs text-slate-500 hover:text-white">Cancel</button><button type="submit" disabled={!appIdea.trim()} className="min-h-12 px-6 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 border border-violet-300/20 shadow-[0_15px_45px_rgba(124,58,237,.25)] text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-40"><Sparkles className="w-4 h-4" /> Generate Complete Project with Mentor AI <ArrowRight className="w-4 h-4" /></button></div>}
          </form>

          <aside className="lg:sticky lg:top-20 space-y-4">
            <section className="glass-panel rounded-3xl p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><Sparkles className="w-4 h-4 text-violet-300" /> What Mentor AI will create</div><div className="space-y-3 mt-4">{['Product summary & target users','Pages and user journeys','Frontend component plan','Backend APIs & data model','Authentication & security','Build With DevMentor execution guide','Frontend / backend / database copy prompts','Task-specific AI tool recommendations','Verification checkpoints & failure help','Roadmap, testing & deployment plan'].map((item,i)=><div key={item} className="flex gap-2.5 text-[10px] text-slate-400"><span className="w-5 h-5 rounded-md bg-violet-500/8 border border-violet-400/12 grid place-items-center text-violet-300 font-mono shrink-0">{i+1}</span><span className="pt-0.5">{item}</span></div>)}</div></section>
            <section className="glass-panel rounded-3xl p-5"><div className="text-xs font-bold text-white flex items-center gap-2"><ListChecks className="w-4 h-4 text-cyan-300" /> Write your real requirements</div><p className="text-[10px] text-slate-500 mt-2 leading-5">Describe the actual product you want. Empty optional fields stay unknown instead of being replaced by a sample project.</p><div className="space-y-2 mt-4 text-[10px] text-slate-400">{['Who uses it and what problem do they have?','What must the first useful version do?','What data belongs to each user or role?','What must happen on the trusted backend?','What needs authentication, security, AI, realtime, payments, or deployment?'].map((item)=><div key={item} className="rounded-xl border border-white/5 bg-black/10 p-3">{item}</div>)}</div></section>
            <section className="rounded-3xl p-5 bg-gradient-to-br from-violet-500/8 to-cyan-500/5 border border-violet-400/12"><div className="text-xs font-bold text-white flex items-center gap-2"><DevMentorLogoIcon className="w-4 h-4" /> You can write simply</div><p className="text-[10px] text-slate-400 mt-2 leading-5">You do not need technical words. Write what you want in normal language. DevMentor will choose the architecture, then open Build With DevMentor with the exact implementation order, prompts, tools, checks, and failure help.</p></section>
          </aside>
        </div>
      </div>
    </div>
  );
};

const Field: React.FC<{ label: string; helper?: string; children: React.ReactNode }> = ({ label, helper, children }) => <label className="block"><div className="flex items-end justify-between gap-3 mb-1.5"><span className="text-xs font-semibold text-slate-300">{label}</span>{helper && <span className="text-[9px] text-slate-600 text-right">{helper}</span>}</div>{children}</label>;
