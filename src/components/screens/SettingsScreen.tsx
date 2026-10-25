import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import { useEffect, useMemo, useState } from 'react';
import {
  Bell, BrainCircuit, Download, Lock, Palette, Save, ShieldCheck, Trash2, UserRound,
  Code2, Boxes, GraduationCap, Database, RotateCcw, LogOut, MonitorCog, SlidersHorizontal,
  Wrench, Globe2, HardDrive, Eye, FolderKanban, Sparkles, Shield, Laptop,
} from 'lucide-react';
import { useAuth } from '../../firebase/authContext';
import {
  defaultDeveloperPreferences,
  getDeveloperPreferences,
  saveDeveloperPreferences,
  getDeveloperProfile,
  type DeveloperPreferences,
} from '../../firebase/developerProfileService';
import { getUserProjects } from '../../firebase/firestoreService';
import { isFirebaseConfigured } from '../../firebase/config';

type SectionId = 'appearance'|'mentor'|'notifications'|'account'|'projects'|'ai-tools'|'learning'|'security'|'data';

type ToggleKey = { [K in keyof DeveloperPreferences]: DeveloperPreferences[K] extends boolean ? K : never }[keyof DeveloperPreferences];

const sectionItems: {id:SectionId;label:string;icon:React.ComponentType<{className?:string}>}[] = [
  {id:'appearance',label:'Appearance',icon:Palette},
  {id:'mentor',label:'Mentor AI',icon:BrainCircuit},
  {id:'notifications',label:'Notifications',icon:Bell},
  {id:'account',label:'Account & Privacy',icon:UserRound},
  {id:'projects',label:'Project Defaults',icon:FolderKanban},
  {id:'ai-tools',label:'AI Tools',icon:Sparkles},
  {id:'learning',label:'Learning',icon:GraduationCap},
  {id:'security',label:'Security',icon:ShieldCheck},
  {id:'data',label:'Data Management',icon:Database},
];

const fieldClass = 'w-full mt-1.5 rounded-xl bg-black/20 border border-white/7 px-3 py-2.5 text-xs text-white outline-none focus:border-violet-400/30';

function ToggleRow({label,description,enabled,onClick}:{label:string;description:string;enabled:boolean;onClick:()=>void}) {
  return <button type="button" onClick={onClick} className="w-full spatial-card rounded-xl p-4 flex items-center justify-between gap-4 text-left">
    <div><div className="text-xs font-semibold text-slate-200">{label}</div><div className="text-[10px] text-slate-500 mt-1 leading-5">{description}</div></div>
    <span className={`w-11 h-6 rounded-full p-1 transition-colors shrink-0 ${enabled?'bg-violet-500/60':'bg-slate-800'}`}><span className={`block w-4 h-4 rounded-full bg-white transition-transform ${enabled?'translate-x-5':'translate-x-0'}`}/></span>
  </button>;
}

function SelectField({label,value,options,onChange,helper}:{label:string;value:string;options:string[];onChange:(v:string)=>void;helper?:string}) {
  return <label className="block"><span className="text-[10px] text-slate-400">{label}</span><select value={value} onChange={(e)=>onChange(e.target.value)} className={fieldClass}>{options.map((option)=><option key={option} value={option}>{option}</option>)}</select>{helper&&<span className="text-[9px] text-slate-600 mt-1 block">{helper}</span>}</label>;
}

function TextField({label,value,onChange,placeholder,helper}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;helper?:string}) {
  return <label className="block"><span className="text-[10px] text-slate-400">{label}</span><input value={value} onChange={(e)=>onChange(e.target.value)} placeholder={placeholder} className={fieldClass}/>{helper&&<span className="text-[9px] text-slate-600 mt-1 block">{helper}</span>}</label>;
}

const downloadJson = (filename:string, value:unknown) => {
  const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=filename; a.click(); URL.revokeObjectURL(url);
};

export const SettingsScreen: React.FC = () => {
  const { user, signOut } = useAuth();
  const [preferences,setPreferences]=useState<DeveloperPreferences>(defaultDeveloperPreferences);
  const [section,setSection]=useState<SectionId>('appearance');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState('');
  const [loadFailed,setLoadFailed]=useState(false);
  const [loadAttempt,setLoadAttempt]=useState(0);

  const setPref = <K extends keyof DeveloperPreferences>(key:K,value:DeveloperPreferences[K]) => setPreferences((prev)=>({...prev,[key]:value}));
  const toggle=(key:ToggleKey)=>setPreferences((prev)=>({...prev,[key]:!prev[key]}));

  const applyVisualPreferences=(data:DeveloperPreferences)=>{
    const root=document.documentElement;
    const resolvedTheme=data.theme==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):data.theme;
    root.dataset.devmentorTheme=resolvedTheme;
    root.dataset.devmentorAccent=data.accentColor;
    root.classList.toggle('manual-reduced-motion',!data.motion||data.reducedAnimations);
    root.style.fontSize=data.fontScale==='small'?'14px':data.fontScale==='large'?'18px':'16px';
  };

  useEffect(()=>{let active=true;setLoading(true);setLoadFailed(false);(async()=>{if(!user?.uid){setLoading(false);return;}try{const data=await getDeveloperPreferences(user.uid);if(active){setPreferences(data);applyVisualPreferences(data);}}catch(error:any){if(active){setLoadFailed(true);setNotice(userFacingError(error, 'Could not load settings.'));}}finally{if(active)setLoading(false);}})();return()=>{active=false;};},[user?.uid,loadAttempt]);

  const syncLocal=(data:DeveloperPreferences)=>{
    const pairs:Record<string,string>={
      devmentor_spatial_motion:data.motion?'on':'off', devmentor_notifications:data.notifications?'on':'off', devmentor_ai_hints:data.aiHints?'on':'off',
      devmentor_private_profile:data.privateProfile?'on':'off', devmentor_copilot_mode:data.defaultCopilotMode, devmentor_theme:data.theme,
      devmentor_accent:data.accentColor, devmentor_font_scale:data.fontScale, devmentor_prefer_free_ai:data.preferFreeTools?'on':'off',
      devmentor_ai_budget:data.aiBudget, devmentor_preferred_language:data.preferredProgrammingLanguage, devmentor_package_manager:data.packageManager,
      devmentor_beginner_explanation:data.beginnerExplanation?'on':'off',
      devmentor_autosave:data.autoSaveDrafts?'on':'off', devmentor_practice_difficulty:data.practiceDifficulty,
    };
    Object.entries(pairs).forEach(([key,value])=>storage.setItem(key,value));
  };

  const save=async()=>{if(loading||loadFailed||saving)return;if(!user?.uid){setNotice('Sign in to sync settings.');return;}setSaving(true);setNotice('');try{await saveDeveloperPreferences(user.uid,preferences);applyVisualPreferences(preferences);syncLocal(preferences);window.dispatchEvent(new CustomEvent('devmentor-preferences-changed',{detail:preferences}));setNotice('Settings saved to your DevMentor account and applied on this device.');}catch(error:any){setNotice(userFacingError(error, 'Settings could not be saved.'));}finally{setSaving(false);}};

  const clearCopilotHistory=()=>{if(!user?.uid)return;storage.keys().filter((key)=>key.startsWith(`devmentor_copilot_messages_${user.uid}_`)||key===`devmentor_copilot_prefill:${user.uid}`||key.startsWith(`devmentor_copilot_prefill:${user.uid}:`)).forEach((key)=>storage.removeItem(key));setNotice('Local Mentor AI drafts cleared for your account. Saved cloud conversations are retained.');};
  const clearDrafts=()=>{if(!user?.uid)return;storage.keys().filter((key)=>key.startsWith(`devmentor_draft_${user.uid}_`)||key.startsWith(`devmentor_vibe_workspace:${user.uid}:`)||key.startsWith(`devmentor_ai_experiments_${user.uid}_`)||key.startsWith(`devmentor_lab_history:${user.uid}:`)&&key.endsWith(':draft')).forEach((key)=>storage.removeItem(key));setNotice('Local workspace drafts cleared for your account on this browser.');};
  const clearRecentlyViewed=()=>{if(!user?.uid)return;storage.keys().filter((key)=>key.startsWith(`devmentor_recent:${user.uid}:`)||key.startsWith(`devmentor_recently_viewed:${user.uid}:`)).forEach((key)=>storage.removeItem(key));setNotice('Recently viewed local data cleared for your account.');};
  const resetSettings=()=>{const reset={...defaultDeveloperPreferences,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'};setPreferences(reset);applyVisualPreferences(reset);setNotice('Defaults restored locally. Click Save Settings to sync them to your account.');};

  const exportAll=async()=>{if(!user?.uid){downloadJson('devmentor-settings.json',{preferences});return;}setNotice('Preparing your export…');try{const [profile,projects]=await Promise.all([getDeveloperProfile(user.uid),getUserProjects(user.uid)]);downloadJson('devmentor-data-export.json',{exportedAt:new Date().toISOString(),account:{uid:user.uid,email:user.email,displayName:user.displayName,createdAt:user.metadata.creationTime},profile,preferences,projects});setNotice('Your DevMentor profile, settings and projects were exported.');}catch(error:any){setNotice(userFacingError(error, 'Could not export all data.'));}};

  const accountProvider=useMemo(()=>user?.providerData?.map((p)=>p.providerId).filter(Boolean).join(', ')||'Not signed in',[user]);
  const detectedOS=useMemo(()=>{const p=navigator.platform.toLowerCase();if(p.includes('mac'))return 'macOS';if(p.includes('win'))return 'Windows';if(p.includes('linux'))return 'Linux';return 'Browser';},[]);

  return <div className="max-w-7xl mx-auto pb-16 space-y-6">
    {loadFailed&&<div role="alert" className="text-xs text-amber-200">Settings could not be loaded. Retry before saving. <button className="underline" onClick={()=>setLoadAttempt(value=>value+1)}>Retry settings</button></div>}
    <header className="rounded-[30px] p-6 sm:p-8 border border-slate-700/60 bg-slate-950/80 relative overflow-hidden">
      <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-violet-600/10 blur-3xl"/>
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5"><div><div className="text-[10px] uppercase tracking-[.25em] text-slate-500">DEVMENTOR CONTROL CENTER</div><h1 className="text-3xl font-bold text-white mt-2">Settings that actually control your workspace.</h1><p className="text-xs text-slate-500 mt-2 max-w-3xl leading-6">Personalize the interface, Mentor AI, project defaults, AI-tool recommendations, learning behavior, privacy and data controls. Account preferences sync through your protected Firebase user document.</p></div><button onClick={save} disabled={saving||loading||loadFailed} className="px-4 py-3 rounded-xl bg-violet-600 text-xs font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50"><Save className="w-4 h-4"/>{saving?'Saving…':'Save Settings'}</button></div>
    </header>

    <div className="grid lg:grid-cols-[220px_1fr] gap-5">
      <aside className="glass-panel rounded-3xl p-2 h-fit lg:sticky lg:top-24">{sectionItems.map(({id,label,icon:Icon})=><button key={id} onClick={()=>setSection(id)} className={`w-full px-3 py-3 rounded-2xl flex items-center gap-2.5 text-xs text-left transition ${section===id?'bg-violet-500/12 border border-violet-400/18 text-white':'border border-transparent text-slate-500 hover:text-slate-200'}`}><Icon className="w-4 h-4"/>{label}</button>)}</aside>

      <div className="space-y-5">
        {section==='appearance'&&<><Section title="Appearance & Experience" icon={Palette} description="Control visual density, theme and motion on this device.">
          <div className="grid md:grid-cols-2 gap-4"><SelectField label="Theme" value={preferences.theme} options={['dark','light','system']} onChange={(v)=>setPref('theme',v as DeveloperPreferences['theme'])}/><SelectField label="Accent color" value={preferences.accentColor} options={['violet','cyan','emerald','amber','rose']} onChange={(v)=>setPref('accentColor',v as DeveloperPreferences['accentColor'])}/><SelectField label="Font size" value={preferences.fontScale} options={['small','medium','large']} onChange={(v)=>setPref('fontScale',v as DeveloperPreferences['fontScale'])}/><SelectField label="Layout density" value={preferences.comfortableLayout?'Comfortable':'Compact'} options={['Comfortable','Compact']} onChange={(v)=>setPref('comfortableLayout',v==='Comfortable')}/></div>
          <div className="grid md:grid-cols-2 gap-3 mt-4"><ToggleRow label="Spatial motion" description="Depth, ambient movement and animated transitions." enabled={preferences.motion} onClick={()=>toggle('motion')}/><ToggleRow label="Reduced animations" description="Reduce non-essential animation for focus or accessibility." enabled={preferences.reducedAnimations} onClick={()=>toggle('reducedAnimations')}/><ToggleRow label="Compact navigation" description="Prefer a tighter sidebar/navigation layout." enabled={preferences.compactNavigation} onClick={()=>toggle('compactNavigation')}/><ToggleRow label="Comfortable spacing" description="Use roomier cards and controls for easier reading." enabled={preferences.comfortableLayout} onClick={()=>toggle('comfortableLayout')}/></div>
        </Section></>}

        {section==='mentor'&&<><Section title="Mentor AI Preferences" icon={BrainCircuit} description="Choose how much guidance Mentor AI gives and how cautious it should be.">
          <div className="grid sm:grid-cols-3 gap-2">{(['guided','normal','expert'] as const).map((mode)=><button key={mode} onClick={()=>setPref('defaultCopilotMode',mode)} className={`rounded-xl p-4 border text-left ${preferences.defaultCopilotMode===mode?'bg-cyan-500/8 border-cyan-400/20':'bg-black/15 border-white/5'}`}><div className="text-xs font-semibold text-white capitalize">{mode}</div><div className="text-[9px] text-slate-600 mt-1">{mode==='guided'?'Step-by-step beginner checkpoints':mode==='normal'?'Balanced detail and speed':'Deeper technical responses'}</div></button>)}</div>
          <div className="grid md:grid-cols-2 gap-4 mt-4"><SelectField label="Code explanation detail" value={preferences.codeDetail} options={['concise','balanced','detailed']} onChange={(v)=>setPref('codeDetail',v as DeveloperPreferences['codeDetail'])}/><SelectField label="AI response language" value={preferences.aiResponseLanguage} options={['English','Hindi','Hinglish','Spanish','French','German']} onChange={(v)=>setPref('aiResponseLanguage',v)}/><TextField label="Preferred programming language" value={preferences.preferredProgrammingLanguage} onChange={(v)=>setPref('preferredProgrammingLanguage',v)} placeholder="JavaScript / TypeScript"/><TextField label="Preferred tech stack" value={preferences.preferredStack} onChange={(v)=>setPref('preferredStack',v)} placeholder="React + Firebase"/></div>
          <div className="grid md:grid-cols-2 gap-3 mt-4"><ToggleRow label="Proactive AI hints" description="Show contextual Mentor AI suggestions while you build." enabled={preferences.aiHints} onClick={()=>toggle('aiHints')}/><ToggleRow label="Beginner explanation mode" description="Define jargon and explain where to click/type before advanced details." enabled={preferences.beginnerExplanation} onClick={()=>toggle('beginnerExplanation')}/><ToggleRow label="Confirm major changes" description="Ask before destructive or broad project changes." enabled={preferences.confirmMajorChanges} onClick={()=>toggle('confirmMajorChanges')}/><ToggleRow label="Automatic security warnings" description="Surface secret, auth and unsafe deployment concerns proactively." enabled={preferences.autoSecurityWarnings} onClick={()=>toggle('autoSecurityWarnings')}/><ToggleRow label="Prefer free tools" description="Bias tool recommendations toward suitable free options." enabled={preferences.preferFreeTools} onClick={()=>toggle('preferFreeTools')}/></div>
        </Section></>}

        {section==='notifications'&&<Section title="Notifications & Email" icon={Bell} description="Choose which real DevMentor events appear in-app and which meaningful events may also reach your verified account email.">
          <div className="text-[9px] uppercase tracking-[.18em] text-rose-300 mb-3">Critical notifications</div>
          <div className="grid md:grid-cols-2 gap-3"><ToggleRow label="Important notices" description="Critical system, policy, deadline, or action-required notices." enabled={preferences.notificationImportant} onClick={()=>toggle('notificationImportant')}/><ToggleRow label="Security alerts" description="Repository security and security-control warnings." enabled={preferences.notificationSecurityAlerts} onClick={()=>toggle('notificationSecurityAlerts')}/><ToggleRow label="Account notices" description="Important authentication and account communication." enabled={preferences.notificationAccountNotices} onClick={()=>toggle('notificationAccountNotices')}/><ToggleRow label="Important project alerts" description="Project events that require attention." enabled={preferences.notificationProjectActivity} onClick={()=>toggle('notificationProjectActivity')}/></div>
          <div className="text-[9px] uppercase tracking-[.18em] text-violet-300 mt-6 mb-3">Product & learning in-app</div>
          <div className="grid md:grid-cols-2 gap-3"><ToggleRow label="New DevMentor features" description="Published What's New product records." enabled={preferences.notificationProductUpdates} onClick={()=>toggle('notificationProductUpdates')}/><ToggleRow label="New lessons" description="Trusted Academy publishing updates." enabled={preferences.notificationLearning} onClick={()=>toggle('notificationLearning')}/><ToggleRow label="New practice problems" description="Trusted Practice publishing updates." enabled={preferences.notificationPractice} onClick={()=>toggle('notificationPractice')}/><ToggleRow label="Achievements" description="Notify only when real activity unlocks a milestone." enabled={preferences.notificationAchievements} onClick={()=>toggle('notificationAchievements')}/><ToggleRow label="Roadmap reminders" description="Relevant unfinished build milestones." enabled={preferences.notificationRoadmap} onClick={()=>toggle('notificationRoadmap')}/><ToggleRow label="Deployment warnings" description="Production-readiness and launch alerts." enabled={preferences.notificationDeployment} onClick={()=>toggle('notificationDeployment')}/><ToggleRow label="Mentor AI updates" description="Mentor AI capability/product notices." enabled={preferences.notificationAiSuggestions} onClick={()=>toggle('notificationAiSuggestions')}/></div>
          <div className="text-[9px] uppercase tracking-[.18em] text-cyan-300 mt-6 mb-3">Email notifications</div>
          <div className="grid md:grid-cols-2 gap-3"><ToggleRow label="Important emails" description="Meaningful critical system notices. Default ON." enabled={preferences.emailImportant} onClick={()=>toggle('emailImportant')}/><ToggleRow label="Security alerts" description="High/critical repository or security issues. Default ON." enabled={preferences.emailSecurity} onClick={()=>toggle('emailSecurity')}/><ToggleRow label="Account notices" description="High/critical account notices. Default ON." enabled={preferences.emailAccount} onClick={()=>toggle('emailAccount')}/><ToggleRow label="Project alerts" description="High/critical project warnings. Default ON." enabled={preferences.emailProject} onClick={()=>toggle('emailProject')}/><ToggleRow label="Learning updates" description="Optional lesson/practice email communication. Default OFF." enabled={preferences.emailLearning} onClick={()=>toggle('emailLearning')}/><ToggleRow label="Product updates / What's New" description="Optional release emails. Never silently enabled. Default OFF." enabled={preferences.emailProductUpdates} onClick={()=>toggle('emailProductUpdates')}/><ToggleRow label="Achievement emails" description="Optional milestone emails. Default OFF." enabled={preferences.emailAchievements} onClick={()=>toggle('emailAchievements')}/></div>
          <div className="grid md:grid-cols-2 gap-4 mt-4"><SelectField label="Email digest" value={preferences.emailDigest} options={['never','daily','weekly']} onChange={(v)=>setPref('emailDigest',v as DeveloperPreferences['emailDigest'])} helper="Normal opted-in updates can be grouped instead of creating one email per small event."/><div className="rounded-xl border border-amber-400/10 bg-amber-500/[.03] p-4 text-[10px] leading-5 text-slate-500"><Shield className="w-4 h-4 text-amber-300 inline mr-2"/>Email is sent only by the trusted backend to your verified authentication email. Product/marketing email remains opt-in.</div></div>
        </Section>}


        {section==='account'&&<><Section title="Account" icon={UserRound} description="Identity and device preferences. Profile editing remains available in the dedicated Profile tab."><div className="grid md:grid-cols-2 gap-4"><ReadOnly label="Name" value={user?.displayName||'Not provided'}/><ReadOnly label="Email" value={user?.email||'Not signed in'}/><ReadOnly label="Signed-in provider" value={accountProvider}/><ReadOnly label="Account created" value={user?.metadata.creationTime||'Unknown'}/><SelectField label="Operating system" value={preferences.operatingSystem} options={['auto','macOS','Windows','Linux','Android','iOS']} onChange={(v)=>setPref('operatingSystem',v as DeveloperPreferences['operatingSystem'])} helper={`Detected: ${detectedOS}`}/><TextField label="Time zone" value={preferences.timezone} onChange={(v)=>setPref('timezone',v)} /><SelectField label="Interface language" value={preferences.interfaceLanguage} options={['English','Hindi','Hinglish','Spanish','French','German']} onChange={(v)=>setPref('interfaceLanguage',v)}/></div></Section>
          <Section title="Privacy" icon={Eye} description="Control what may be shown on future sharing/community surfaces."><div className="grid md:grid-cols-2 gap-3"><ToggleRow label="Private developer profile" description="Keep your developer identity private by default." enabled={preferences.privateProfile} onClick={()=>toggle('privateProfile')}/><ToggleRow label="Public achievements" description="Allow unlocked milestones on public profile surfaces." enabled={preferences.publicAchievements} onClick={()=>toggle('publicAchievements')}/><ToggleRow label="Public projects" description="Allow project cards on public profile surfaces." enabled={preferences.publicProjects} onClick={()=>toggle('publicProjects')}/><ToggleRow label="Public coding statistics" description="Allow solved/attempted coding statistics to be displayed." enabled={preferences.publicCodingStats} onClick={()=>toggle('publicCodingStats')}/><ToggleRow label="Activity analytics" description="Allow DevMentor to use recorded activity for your own progress insights." enabled={preferences.allowActivityAnalytics} onClick={()=>toggle('allowActivityAnalytics')}/></div></Section></>}

        {section==='projects'&&<Section title="Projects & Development Defaults" icon={Code2} description="Pre-fill future project choices while still allowing every project to override them."><div className="grid md:grid-cols-2 gap-4"><TextField label="Default project type" value={preferences.defaultProjectType} onChange={(v)=>setPref('defaultProjectType',v)} placeholder="Web App"/><TextField label="Default framework" value={preferences.defaultFramework} onChange={(v)=>setPref('defaultFramework',v)} placeholder="React + Vite"/><TextField label="Default backend" value={preferences.defaultBackend} onChange={(v)=>setPref('defaultBackend',v)} /><TextField label="Default database" value={preferences.defaultDatabase} onChange={(v)=>setPref('defaultDatabase',v)} /><TextField label="Default deployment" value={preferences.defaultDeployment} onChange={(v)=>setPref('defaultDeployment',v)} /><SelectField label="Package manager" value={preferences.packageManager} options={['npm','pnpm','yarn']} onChange={(v)=>setPref('packageManager',v as DeveloperPreferences['packageManager'])}/><TextField label="Preferred code editor" value={preferences.preferredEditor} onChange={(v)=>setPref('preferredEditor',v)} /><SelectField label="Default project visibility" value={preferences.defaultProjectVisibility} options={['private','public']} onChange={(v)=>setPref('defaultProjectVisibility',v as DeveloperPreferences['defaultProjectVisibility'])}/></div><div className="mt-4"><ToggleRow label="Auto-save local drafts" description="Save supported editor/AI Lab drafts in this browser while you work." enabled={preferences.autoSaveDrafts} onClick={()=>toggle('autoSaveDrafts')}/></div></Section>}

        {section==='ai-tools'&&<Section title="AI Tool Preferences" icon={Boxes} description="Used by Dev AI Mentor to rank tool recommendations around your budget, platform and privacy needs."><div className="grid md:grid-cols-2 gap-4"><SelectField label="Budget" value={preferences.aiBudget} options={['Free Only','Freemium','Paid','Open Source','Any']} onChange={(v)=>setPref('aiBudget',v as DeveloperPreferences['aiBudget'])}/><TextField label="Platform preference" value={preferences.aiPlatformPreference} onChange={(v)=>setPref('aiPlatformPreference',v)} placeholder="Web + macOS"/><SelectField label="Privacy preference" value={preferences.aiPrivacyPreference} options={['standard','privacy-first','local-only']} onChange={(v)=>setPref('aiPrivacyPreference',v as DeveloperPreferences['aiPrivacyPreference'])}/><TextField label="Preferred coding assistant" value={preferences.preferredCodingAssistant} onChange={(v)=>setPref('preferredCodingAssistant',v)}/><TextField label="Preferred design tool" value={preferences.preferredDesignTool} onChange={(v)=>setPref('preferredDesignTool',v)}/><TextField label="Preferred deployment tool" value={preferences.preferredDeploymentTool} onChange={(v)=>setPref('preferredDeploymentTool',v)}/></div><div className="mt-4"><ToggleRow label="Prefer local/offline AI" description="Prioritize suitable local/self-hosted tools when possible." enabled={preferences.preferLocalAI} onClick={()=>toggle('preferLocalAI')}/></div></Section>}

        {section==='learning'&&<Section title="Learning & Practice" icon={GraduationCap} description="Personalize difficulty, hints and your daily practice target."><div className="grid md:grid-cols-2 gap-4"><SelectField label="Practice difficulty" value={preferences.practiceDifficulty} options={['adaptive','easy','medium','hard']} onChange={(v)=>setPref('practiceDifficulty',v as DeveloperPreferences['practiceDifficulty'])}/><label className="block"><span className="text-[10px] text-slate-400">Daily practice goal</span><input type="number" min={1} max={50} value={preferences.dailyPracticeGoal} onChange={(e)=>setPref('dailyPracticeGoal',Math.max(1,Math.min(50,Number(e.target.value)||1)))} className={fieldClass}/><span className="text-[9px] text-slate-600 mt-1 block">Problems per day</span></label></div><div className="grid md:grid-cols-2 gap-3 mt-4"><ToggleRow label="Show practice hints" description="Allow progressive hints while solving problems." enabled={preferences.showPracticeHints} onClick={()=>toggle('showPracticeHints')}/><ToggleRow label="Weak-topic recommendations" description="Use real learning/practice evidence to suggest weak topics." enabled={preferences.weakTopicRecommendations} onClick={()=>toggle('weakTopicRecommendations')}/></div></Section>}

        {section==='security'&&<><Section title="Account & Security Status" icon={Lock} description="Current security facts DevMentor can verify from this client."><div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3"><StatusCard label="Signed-in account" value={user?.email||'Not signed in'} ok={Boolean(user)}/><StatusCard label="Firebase client" value={isFirebaseConfigured?'Configured':'Not configured'} ok={isFirebaseConfigured}/><StatusCard label="Authentication provider" value={accountProvider} ok={Boolean(user)}/><StatusCard label="Preference sync" value={user?'Owner-protected user document':'Sign in required'} ok={Boolean(user)}/></div><div className="mt-4 p-4 rounded-2xl border border-amber-400/10 bg-amber-500/[.035] text-[10px] leading-5 text-slate-400"><Shield className="w-4 h-4 text-amber-300 inline mr-2"/>Active-device/session revocation and “sign out all devices” require trusted server-side Firebase Admin support. DevMentor does not fake that control. You can safely sign out this browser below.</div><button onClick={signOut} disabled={!user} className="mt-4 px-4 py-2.5 rounded-xl border border-rose-400/15 bg-rose-500/6 text-xs text-rose-200 flex items-center gap-2 disabled:opacity-40"><LogOut className="w-4 h-4"/> Sign out this device</button></Section></>}

        {section==='data'&&<Section title="Data Management" icon={HardDrive} description="Export, clear or reset data without pretending to delete information the client cannot safely remove."><div className="grid md:grid-cols-2 gap-3"><ActionCard icon={Download} title="Export all DevMentor data" description="Download profile, settings and your Firestore projects as JSON." onClick={exportAll}/><ActionCard icon={Download} title="Export preferences only" description="Download only your current Settings values." onClick={()=>downloadJson('devmentor-preferences.json',preferences)}/><ActionCard icon={Trash2} title="Clear Mentor AI history" description="Remove this browser's local Mentor AI conversations." onClick={clearCopilotHistory} danger/><ActionCard icon={Trash2} title="Clear local drafts" description="Remove supported workspace/editor drafts stored on this browser." onClick={clearDrafts} danger/><ActionCard icon={Trash2} title="Clear recently viewed" description="Clear local recently-viewed tool/content history." onClick={clearRecentlyViewed} danger/><ActionCard icon={RotateCcw} title="Reset settings" description="Restore DevMentor defaults locally; Save to sync them." onClick={resetSettings}/></div><div className="mt-4 p-4 rounded-2xl border border-white/6 bg-black/15 text-[10px] leading-5 text-slate-500"><Wrench className="w-4 h-4 inline mr-2 text-cyan-300"/>Deleting the complete Firebase account, authentication identity, or all server-side project data requires an explicit destructive account-deletion workflow with re-authentication. This page intentionally does not pretend that clearing browser data deletes cloud data.</div></Section>}
      </div>
    </div>
    {notice&&<div className="rounded-xl border border-cyan-400/15 bg-cyan-500/6 p-3 text-[10px] text-cyan-100">{notice}</div>}
  </div>;
};

const Section=({title,description,icon:Icon,children}:{title:string;description:string;icon:React.ComponentType<{className?:string}>;children:React.ReactNode})=><section className="glass-panel rounded-3xl p-5 sm:p-6"><div className="flex items-start gap-3"><div className="w-10 h-10 rounded-xl bg-violet-500/8 border border-violet-400/12 grid place-items-center shrink-0"><Icon className="w-4 h-4 text-violet-300"/></div><div><h2 className="text-sm font-bold text-white">{title}</h2><p className="text-[10px] text-slate-500 mt-1 leading-5">{description}</p></div></div><div className="mt-5">{children}</div></section>;
const ReadOnly=({label,value}:{label:string;value:string})=><div className="rounded-xl bg-black/15 border border-white/5 p-3"><div className="text-[9px] text-slate-600">{label}</div><div className="text-xs text-slate-200 mt-1 break-words">{value}</div></div>;
const StatusCard=({label,value,ok}:{label:string;value:string;ok:boolean})=><div className="spatial-card rounded-xl p-4"><div className="text-[9px] text-slate-600">{label}</div><div className={`text-xs font-semibold mt-1 ${ok?'text-emerald-200':'text-amber-200'}`}>{value}</div></div>;
const ActionCard=({icon:Icon,title,description,onClick,danger=false}:{icon:React.ComponentType<{className?:string}>;title:string;description:string;onClick:()=>void;danger?:boolean})=><button onClick={onClick} className="glass-panel rounded-2xl p-5 text-left flex items-start gap-3"><Icon className={`w-5 h-5 ${danger?'text-rose-300':'text-cyan-300'}`}/><div><div className="text-xs font-semibold text-white">{title}</div><div className="text-[10px] text-slate-500 mt-1 leading-5">{description}</div></div></button>;
