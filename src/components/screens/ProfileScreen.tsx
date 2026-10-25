import { userFacingError } from '../../utils/userFacingError';
import { Avatar } from '../ui/Avatar';
import { storage } from '../../utils/browserStorage';
import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  Code2,
  Download,
  ExternalLink,
  FileText,
  Github,
  Globe,
  Linkedin,
  Lock,
  MapPin,
  Pencil,
  Printer,
  Save,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserRound,
} from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useDeveloperActivity } from '../../hooks/useDeveloperActivity';
import { buildSkillInsights } from '../../utils/developerInsights';
import {
  defaultDeveloperPreferences,
  defaultDeveloperProfile,
  getDeveloperPreferences,
  getDeveloperProfile,
  saveDeveloperPreferences,
  saveDeveloperProfile,
  type DeveloperPreferences,
  type DeveloperProfileData,
} from '../../firebase/developerProfileService';

function safeUrl(value:string) {
  const trimmed=value.trim();
  if(!trimmed) return '';
  try {
    const url=new URL(/^https?:\/\//i.test(trimmed)?trimmed:`https://${trimmed}`);
    return ['http:','https:'].includes(url.protocol)?url.toString():'';
  } catch { return ''; }
}

function roadmapPercent(project:Project) {
  const tasks=project.blueprint.roadmap.flatMap((phase)=>phase.tasks);
  return tasks.length ? Math.round((tasks.filter((task)=>task.completed).length/tasks.length)*100) : 0;
}

const fieldClass='w-full mt-1.5 rounded-xl bg-black/20 border border-white/7 px-3 py-2.5 text-xs text-white placeholder:text-slate-700 focus:border-violet-400/30';

const ChipEditor: React.FC<{
  label:string;
  values:string[];
  placeholder:string;
  limit:number;
  onChange:(values:string[])=>void;
}> = ({label,values,placeholder,limit,onChange}) => {
  const [input,setInput]=useState('');
  const add=()=>{
    const value=input.trim();
    if(!value || values.some((item)=>item.toLowerCase()===value.toLowerCase()) || values.length>=limit) return;
    onChange([...values,value]);
    setInput('');
  };
  return <div>
    <div className="flex items-center justify-between"><span className="text-[10px] text-slate-500">{label}</span><span className="text-[9px] text-slate-700">{values.length}/{limit}</span></div>
    <div className="flex gap-2 mt-1.5"><input value={input} onChange={(e)=>setInput(e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter'){e.preventDefault();add();}}} placeholder={placeholder} className="flex-1 rounded-xl bg-black/20 border border-white/7 px-3 py-2.5 text-xs text-white placeholder:text-slate-700"/><button type="button" onClick={add} className="px-3 rounded-xl border border-violet-400/20 text-xs text-violet-200">Add</button></div>
    <div className="flex flex-wrap gap-2 mt-2">{values.map((item)=><button type="button" key={item} onClick={()=>onChange(values.filter((value)=>value!==item))} className="px-2.5 py-1 rounded-lg bg-violet-500/8 border border-violet-400/12 text-[9px] text-violet-200" title="Remove">{item} ×</button>)}</div>
  </div>;
};

export const ProfileScreen: React.FC<{ projects:Project[]; activeProject:Project; onNavigate:(screen:ScreenId)=>void }> = ({ projects, activeProject, onNavigate }) => {
  const { user, loading, stats, courseProgress, practiceProgress, repositoryReport } = useDeveloperActivity(projects);
  const [profile,setProfile]=useState<DeveloperProfileData>(defaultDeveloperProfile);
  const [preferences,setPreferences]=useState<DeveloperPreferences>(defaultDeveloperPreferences);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState('');
  const [profileLoading,setProfileLoading]=useState(true);
  const [loadFailed,setLoadFailed]=useState(false);
  const [loadAttempt,setLoadAttempt]=useState(0);
  const [preview,setPreview]=useState(false);
  const skills=useMemo(()=>buildSkillInsights(courseProgress,practiceProgress).sort((a,b)=>b.score-a.score),[courseProgress,practiceProgress]);
  const topSkills=skills.filter((item)=>item.evidenceTotal>0).slice(0,6);

  useEffect(()=>{
    let active=true;setProfileLoading(true);setLoadFailed(false);
    (async()=>{
      if(!user?.uid)return;
      try {
        const [profileData,prefs]=await Promise.all([getDeveloperProfile(user.uid),getDeveloperPreferences(user.uid)]);
        if(!active)return;
        setProfile({...profileData,fullName:profileData.fullName || user.displayName || '',photoUrl:profileData.photoUrl || user.photoURL || ''});
        setPreferences(prefs);
      } catch(error){if(active){setLoadFailed(true);setNotice(userFacingError(error,'Profile could not be loaded. Retry before saving.'));}}finally{if(active)setProfileLoading(false);}
    })();
    return()=>{active=false;};
  },[user?.uid,user?.displayName,user?.photoURL,loadAttempt]);

  const save=async()=>{
    if(!user?.uid||profileLoading||loadFailed||saving)return;
    setSaving(true);setNotice('');
    try{
      await Promise.all([saveDeveloperProfile(user.uid,profile),saveDeveloperPreferences(user.uid,preferences)]);
      storage.setItem('devmentor_private_profile',preferences.privateProfile?'on':'off');
      window.dispatchEvent(new Event('devmentor-preferences-changed'));
      setNotice('Profile saved to your Firebase account.');
    }catch(error:any){setNotice(userFacingError(error, 'Profile could not be saved.'));}
    finally{setSaving(false);}
  };

  const exportProfile=()=>{
    const payload={
      exportedAt:new Date().toISOString(),
      profile,
      email:user?.email || '',
      joinDate:user?.metadata?.creationTime || null,
      privacy:preferences.privateProfile?'private':'public-ready',
      projects:projects.map((project)=>({title:project.title,idea:project.appIdea,roadmapPercent:roadmapPercent(project),stack:project.blueprint.overview.recommendedStack})),
      topSkills:topSkills.map((skill)=>({name:skill.name,evidenceScore:skill.score})),
      activity:stats,
    };
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');anchor.href=url;anchor.download='devmentor-developer-profile.json';anchor.click();URL.revokeObjectURL(url);
  };

  const achievements=[
    ['First Lesson','Complete your first DevMentor lesson',stats.completedLessons>=1],
    ['Course Explorer','Complete at least five lessons',stats.completedLessons>=5],
    ['Practice Starter','Attempt your first coding problem',stats.attemptedProblems>=1],
    ['Sample Runner','Pass all public samples on a recorded attempt',stats.samplePassed>=1],
    ['Project Builder','Create at least one real project',projects.length>=1],
    ['Roadmap Builder','Complete a roadmap task',stats.completedRoadmapTasks>=1],
    ['Repository Guardian','Run Repository Health',Boolean(repositoryReport)],
  ] as const;
  const unlockedAchievements=achievements.filter(([, ,unlocked])=>unlocked);
  const location=[profile.city,profile.country].filter(Boolean).join(', ');
  const joined=user?.metadata?.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}) : 'Account date unavailable';
  const displayName=profile.fullName || user?.displayName || 'DevMentor Builder';
  const displayPhoto=safeUrl(profile.photoUrl) || user?.photoURL || '';
  const completenessFields=[displayName,profile.headline,profile.bio,profile.role,profile.organization,profile.focusAreas.length,profile.programmingLanguages.length,profile.techStack.length,profile.githubUrl,profile.portfolioUrl];
  const completeness=Math.round((completenessFields.filter(Boolean).length/completenessFields.length)*100);

  const links=[
    {label:'GitHub',value:profile.githubUrl,icon:Github},
    {label:'LinkedIn',value:profile.linkedinUrl,icon:Linkedin},
    {label:'Portfolio',value:profile.portfolioUrl,icon:Globe},
    {label:'Resume',value:profile.resumeUrl,icon:FileText},
  ].filter((item)=>safeUrl(item.value));

  return <div className="max-w-7xl mx-auto pb-16 space-y-6">
    {profileLoading&&<p role="status" className="text-xs text-slate-400">Loading profile…</p>}
    {loadFailed&&<div role="alert" className="text-xs text-amber-200">Profile could not be loaded. <button className="underline" onClick={()=>setLoadAttempt(value=>value+1)}>Retry profile</button></div>}
    <header className="rounded-[30px] p-6 sm:p-8 border border-violet-400/15 bg-gradient-to-r from-violet-950/55 via-slate-950 to-slate-950 relative overflow-hidden">
      <div className="absolute right-0 top-0 w-72 h-72 rounded-full bg-violet-500/8 blur-3xl"/>
      <div className="relative flex flex-col xl:flex-row xl:items-center gap-5">
        <div className="w-24 h-24 rounded-3xl bg-violet-500/10 border border-violet-400/20 overflow-hidden grid place-items-center text-3xl font-bold text-violet-100 shrink-0"><Avatar src={displayPhoto} label={displayName} className="w-full h-full object-cover"/></div>
        <div className="flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[10px] uppercase tracking-[.25em] text-violet-300">DEVELOPER PROFILE</span><span className={`px-2 py-1 rounded-lg text-[9px] border ${preferences.privateProfile?'text-amber-200 border-amber-400/15':'text-emerald-200 border-emerald-400/15'}`}>{preferences.privateProfile?'Private profile':'Public-ready profile'}</span></div><h1 className="text-3xl font-bold text-white mt-2">{displayName}</h1><p className="text-sm text-slate-300 mt-2">{profile.headline || 'Add a professional headline that explains what you build.'}</p><div className="flex flex-wrap gap-3 mt-3 text-[10px] text-slate-500">{profile.role&&<span className="flex items-center gap-1"><BriefcaseBusiness className="w-3 h-3"/>{profile.role}</span>}{profile.organization&&<span>{profile.organization}</span>}{location&&<span className="flex items-center gap-1"><MapPin className="w-3 h-3"/>{location}</span>}<span>Joined {joined}</span></div></div>
        <div className="flex flex-wrap gap-2"><button onClick={()=>setPreview((value)=>!value)} className="px-3 py-2 rounded-xl border border-white/7 text-xs text-slate-300 flex items-center gap-2"><Pencil className="w-3.5 h-3.5"/>{preview?'Edit profile':'Preview profile'}</button><button onClick={exportProfile} className="px-3 py-2 rounded-xl border border-white/7 text-xs text-slate-300 flex items-center gap-2"><Download className="w-3.5 h-3.5"/>Export data</button><button onClick={()=>window.print()} className="px-3 py-2 rounded-xl border border-white/7 text-xs text-slate-300 flex items-center gap-2"><Printer className="w-3.5 h-3.5"/>Print / PDF</button></div>
      </div>
      <div className="relative mt-5 max-w-sm"><div className="flex justify-between text-[9px] text-slate-600"><span>Profile completeness</span><span>{completeness}%</span></div><div className="h-1.5 rounded-full bg-black/30 mt-1.5 overflow-hidden"><div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400" style={{width:`${completeness}%`}}/></div></div>
    </header>

    {!preview && <section className="glass-panel rounded-3xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-white">Identity & professional details</h2><p className="text-[10px] text-slate-500 mt-1">Editable fields are stored under your owner-protected Firebase user document. Email and join date come from authentication.</p></div><UserRound className="w-5 h-5 text-violet-300"/></div>
      <div className="grid xl:grid-cols-2 gap-x-5 gap-y-4 mt-5">
        <label><span className="text-[10px] text-slate-500">Full name *</span><input value={profile.fullName} onChange={(e)=>setProfile((prev)=>({...prev,fullName:e.target.value}))} maxLength={100} placeholder="Your full name" className={fieldClass}/></label>
        <label><span className="text-[10px] text-slate-500">Email (from Google Sign-In)</span><input value={user?.email || ''} readOnly className={`${fieldClass} opacity-60 cursor-not-allowed`}/></label>
        <label><span className="text-[10px] text-slate-500">Professional headline *</span><input value={profile.headline} onChange={(e)=>setProfile((prev)=>({...prev,headline:e.target.value}))} maxLength={120} placeholder="AI student · Full-stack developer" className={fieldClass}/></label>
        <label><span className="text-[10px] text-slate-500">Current role *</span><input value={profile.role} onChange={(e)=>setProfile((prev)=>({...prev,role:e.target.value}))} maxLength={80} placeholder="Student, Developer, Designer…" className={fieldClass}/></label>
        <label><span className="text-[10px] text-slate-500">College / organization</span><input value={profile.organization} onChange={(e)=>setProfile((prev)=>({...prev,organization:e.target.value}))} maxLength={120} placeholder="College, university, company…" className={fieldClass}/></label>
        <label><span className="text-[10px] text-slate-500">Profile photo URL</span><input value={profile.photoUrl} onChange={(e)=>setProfile((prev)=>({...prev,photoUrl:e.target.value}))} maxLength={500} placeholder="Leave blank to use Google photo" className={fieldClass}/></label>
        <label><span className="text-[10px] text-slate-500">City (optional)</span><input value={profile.city} onChange={(e)=>setProfile((prev)=>({...prev,city:e.target.value}))} maxLength={80} placeholder="City" className={fieldClass}/></label>
        <label><span className="text-[10px] text-slate-500">Country (optional)</span><input value={profile.country} onChange={(e)=>setProfile((prev)=>({...prev,country:e.target.value}))} maxLength={80} placeholder="Country" className={fieldClass}/></label>
        <label className="xl:col-span-2"><span className="text-[10px] text-slate-500">Bio / About me *</span><textarea value={profile.bio} onChange={(e)=>setProfile((prev)=>({...prev,bio:e.target.value}))} maxLength={800} placeholder="Describe your interests, goals, experience, and the kind of developer you are becoming…" className="w-full min-h-[130px] mt-1.5 rounded-xl bg-black/20 border border-white/7 p-3 text-xs text-white placeholder:text-slate-700"/></label>
      </div>
    </section>}

    {!preview && <div className="grid xl:grid-cols-2 gap-5">
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5"><div><h2 className="text-sm font-bold text-white">Developer skills & stack</h2><p className="text-[10px] text-slate-500 mt-1">Use tags for the technologies and areas you want visible on your developer profile.</p></div><ChipEditor label="Primary focus areas *" values={profile.focusAreas} placeholder="AI, Backend, DSA…" limit={12} onChange={(focusAreas)=>setProfile((prev)=>({...prev,focusAreas}))}/><ChipEditor label="Programming languages" values={profile.programmingLanguages} placeholder="Python, JavaScript, Java…" limit={16} onChange={(programmingLanguages)=>setProfile((prev)=>({...prev,programmingLanguages}))}/><ChipEditor label="Tech stack" values={profile.techStack} placeholder="React, Firebase, Node.js…" limit={20} onChange={(techStack)=>setProfile((prev)=>({...prev,techStack}))}/></section>
      <section className="glass-panel rounded-3xl p-5 sm:p-6"><div><h2 className="text-sm font-bold text-white">Portfolio & professional links</h2><p className="text-[10px] text-slate-500 mt-1">Add only links you want attached to your developer identity.</p></div><div className="grid gap-4 mt-5"><label><span className="text-[10px] text-slate-500">GitHub</span><input value={profile.githubUrl} onChange={(e)=>setProfile((prev)=>({...prev,githubUrl:e.target.value}))} placeholder="https://github.com/username" className={fieldClass}/></label><label><span className="text-[10px] text-slate-500">LinkedIn</span><input value={profile.linkedinUrl} onChange={(e)=>setProfile((prev)=>({...prev,linkedinUrl:e.target.value}))} placeholder="https://linkedin.com/in/..." className={fieldClass}/></label><label><span className="text-[10px] text-slate-500">Portfolio / website</span><input value={profile.portfolioUrl} onChange={(e)=>setProfile((prev)=>({...prev,portfolioUrl:e.target.value}))} placeholder="https://your-site.com" className={fieldClass}/></label><label><span className="text-[10px] text-slate-500">Resume link</span><input value={profile.resumeUrl} onChange={(e)=>setProfile((prev)=>({...prev,resumeUrl:e.target.value}))} placeholder="Google Drive, portfolio PDF, etc." className={fieldClass}/></label></div></section>
    </div>}

    {!preview && <section className="glass-panel rounded-3xl p-5 sm:p-6"><div className="flex flex-col md:flex-row md:items-center justify-between gap-4"><div><h2 className="text-sm font-bold text-white">Profile controls</h2><p className="text-[10px] text-slate-500 mt-1">Privacy status is stored with your account. DevMentor does not publish a profile automatically.</p></div><button type="button" onClick={()=>setPreferences((prev)=>({...prev,privateProfile:!prev.privateProfile}))} className={`px-4 py-2.5 rounded-xl border text-xs flex items-center gap-2 ${preferences.privateProfile?'border-amber-400/20 bg-amber-500/8 text-amber-100':'border-emerald-400/20 bg-emerald-500/8 text-emerald-100'}`}>{preferences.privateProfile?<Lock className="w-4 h-4"/>:<Globe className="w-4 h-4"/>}{preferences.privateProfile?'Private profile':'Public-ready profile'}</button></div><div className="flex flex-wrap items-center gap-3 mt-5"><button onClick={save} disabled={saving||profileLoading||loadFailed} className="px-4 py-2.5 rounded-xl bg-violet-600 text-xs font-semibold text-white flex items-center gap-2 disabled:opacity-50"><Save className="w-4 h-4"/>{saving?'Saving…':'Save profile'}</button><button onClick={()=>setPreview(true)} className="px-4 py-2.5 rounded-xl border border-white/7 text-xs text-slate-300">Preview portfolio</button>{notice&&<span className="text-[10px] text-cyan-200">{notice}</span>}</div></section>}

    <section className="glass-panel rounded-3xl p-5 sm:p-6"><div className="flex flex-col md:flex-row md:items-center justify-between gap-4"><div><h2 className="text-sm font-bold text-white">Communication</h2><p className="text-[10px] text-slate-500 mt-1">Only your own verified account communication preferences are shown here.</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>onNavigate('whats_new')} className="px-3 py-2.5 rounded-xl border border-cyan-400/15 text-[10px] text-cyan-200">What's New</button><button onClick={()=>onNavigate('settings')} className="px-3 py-2.5 rounded-xl border border-violet-400/15 text-[10px] text-violet-200">Manage Notification Settings →</button></div></div><div className="grid sm:grid-cols-3 gap-3 mt-5"><div className="rounded-xl border border-white/5 bg-black/15 p-4"><div className="text-[9px] text-slate-600">Email</div><div className="text-xs text-slate-200 mt-1 break-all">{user?.email||'Not available'}</div></div><div className="rounded-xl border border-white/5 bg-black/15 p-4"><div className="text-[9px] text-slate-600">Important notices</div><div className={`text-xs font-semibold mt-1 ${preferences.notificationImportant&&preferences.emailImportant?'text-emerald-200':'text-amber-200'}`}>{preferences.notificationImportant?'In-app enabled':'In-app disabled'} · {preferences.emailImportant?'Email enabled':'Email disabled'}</div></div><div className="rounded-xl border border-white/5 bg-black/15 p-4"><div className="text-[9px] text-slate-600">Product updates</div><div className={`text-xs font-semibold mt-1 ${preferences.emailProductUpdates?'text-emerald-200':'text-slate-400'}`}>{preferences.notificationProductUpdates?'In-app enabled':'In-app disabled'} · {preferences.emailProductUpdates?'Email opted in':'Email off'}</div></div></div></section>

    <div className="grid xl:grid-cols-[.82fr_1.18fr] gap-5">
      <div className="space-y-5">
        <section className="glass-panel rounded-3xl p-5"><h2 className="text-sm font-bold text-white">Developer activity</h2><div className="grid grid-cols-2 gap-3 mt-4">{[[stats.completedLessons,'Lessons completed'],[stats.attemptedProblems,'Problems attempted'],[stats.samplePassed,'Sample-passed attempts'],[stats.completedRoadmapTasks,'Roadmap tasks']].map(([value,label])=><div key={String(label)} className="spatial-card rounded-xl p-3"><div className="text-xl font-bold text-white">{loading?'—':String(value)}</div><div className="text-[9px] text-slate-600 mt-1">{label}</div></div>)}</div></section>
        <section className="glass-panel rounded-3xl p-5"><div className="flex items-center justify-between"><h2 className="text-sm font-bold text-white">Top skill evidence</h2><button onClick={()=>onNavigate('skills')} className="text-[10px] text-cyan-300">Open Skill Galaxy →</button></div><div className="space-y-3 mt-4">{topSkills.length?topSkills.map((skill)=><div key={skill.name}><div className="flex justify-between text-[10px]"><span className="text-slate-300">{skill.name}</span><span className="text-slate-600">{skill.score}%</span></div><div className="h-1.5 rounded-full bg-black/30 mt-1.5 overflow-hidden"><div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400" style={{width:`${skill.score}%`}}/></div></div>):<div className="text-[10px] text-slate-600">Complete lessons or attempt practice problems to create skill evidence.</div>}</div></section>
        <section className="glass-panel rounded-3xl p-5"><h2 className="text-sm font-bold text-white">Professional links</h2><div className="space-y-2 mt-4">{links.length?links.map(({label,value,icon:Icon})=><a key={label} href={safeUrl(value)} target="_blank" rel="noreferrer" className="w-full rounded-xl border border-white/6 p-3 flex items-center gap-2 text-xs text-slate-300 hover:border-violet-400/20"><Icon className="w-4 h-4"/>{label}<ExternalLink className="w-3 h-3 ml-auto"/></a>):<div className="rounded-xl border border-white/5 p-3 text-[10px] text-slate-600">No professional links added yet.</div>}</div></section>
      </div>

      <div className="space-y-5">
        <section className="glass-panel rounded-3xl p-5"><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-white">Projects portfolio</h2><p className="text-[10px] text-slate-500 mt-1">Real projects from this DevMentor account.</p></div><button onClick={()=>onNavigate('projects')} className="text-[10px] text-violet-300">Manage projects →</button></div><div className="grid md:grid-cols-2 gap-3 mt-4">{projects.slice(0,6).map((project)=>{const percent=roadmapPercent(project);const current=project.id===activeProject.id;return <button key={project.id} onClick={()=>onNavigate('projects')} className={`text-left rounded-2xl p-4 border ${current?'border-violet-400/25 bg-violet-500/7':'border-white/5 bg-black/10'}`}><div className="flex items-center justify-between"><span className="text-[9px] uppercase tracking-wider text-slate-600">{current?'Current project':'Project'}</span><span className="text-[10px] text-cyan-300">{percent}%</span></div><h3 className="text-sm font-bold text-white mt-2">{project.title}</h3><p className="text-[10px] text-slate-500 mt-1 line-clamp-2">{project.appIdea}</p><div className="h-1.5 rounded-full bg-black/30 mt-3 overflow-hidden"><div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400" style={{width:`${percent}%`}}/></div><div className="text-[9px] text-slate-600 mt-3">{project.blueprint.overview.recommendedStack.frontend}</div></button>;})}</div></section>

        <section className="glass-panel rounded-3xl p-5"><div className="flex items-center justify-between"><div><h2 className="text-sm font-bold text-white">Achievements</h2><p className="text-[10px] text-slate-500 mt-1">Unlocked only from recorded DevMentor activity.</p></div><button onClick={()=>onNavigate('achievements')} className="text-[10px] text-amber-300">Achievement Vault →</button></div><div className="grid sm:grid-cols-2 gap-3 mt-4">{unlockedAchievements.length?unlockedAchievements.map(([title,description])=><div key={title} className="rounded-xl border border-amber-400/10 bg-amber-500/5 p-3"><Trophy className="w-4 h-4 text-amber-300"/><div className="text-xs font-semibold text-white mt-2">{title}</div><div className="text-[9px] text-slate-600 mt-1">{description}</div></div>):<div className="sm:col-span-2 text-[10px] text-slate-600">Your first verified activity will unlock achievements here.</div>}</div></section>

        <section className="glass-panel rounded-3xl p-5"><div className="flex items-start gap-3"><div className="w-10 h-10 rounded-xl bg-cyan-500/8 border border-cyan-400/15 grid place-items-center"><Award className="w-5 h-5 text-cyan-300"/></div><div><h2 className="text-sm font-bold text-white">Certifications & credentials</h2><p className="text-[10px] text-slate-500 mt-1 leading-5">No verified DevMentor certification is issued yet. This profile intentionally does not invent certificates. When a real certification system is connected, verified credentials can appear here.</p></div></div></section>
      </div>
    </div>

    {preview && <section className="rounded-3xl border border-cyan-400/15 bg-[linear-gradient(135deg,rgba(8,47,73,.25),rgba(2,6,23,.96))] p-6 sm:p-8"><div className="flex items-center gap-2 text-[10px] uppercase tracking-[.22em] text-cyan-300"><Sparkles className="w-4 h-4"/>PORTFOLIO PREVIEW</div><h2 className="text-3xl font-bold text-white mt-4">{displayName}</h2><p className="text-base text-slate-300 mt-2">{profile.headline || 'Developer headline not added yet.'}</p><p className="text-xs text-slate-400 leading-6 mt-5 max-w-3xl">{profile.bio || 'Add a bio to explain your developer journey, interests, and goals.'}</p><div className="flex flex-wrap gap-2 mt-5">{[...profile.focusAreas,...profile.programmingLanguages,...profile.techStack].slice(0,24).map((item)=><span key={item} className="px-2.5 py-1 rounded-lg border border-white/6 bg-white/3 text-[9px] text-slate-300">{item}</span>)}</div><div className="grid sm:grid-cols-4 gap-3 mt-6">{[[projects.length,'Projects',BriefcaseBusiness],[stats.completedLessons,'Lessons',BookOpen],[stats.attemptedProblems,'Problems',Code2],[unlockedAchievements.length,'Achievements',Trophy]].map(([value,label,Icon]:any)=><div key={label} className="rounded-2xl bg-black/15 border border-white/5 p-4"><Icon className="w-4 h-4 text-cyan-300"/><div className="text-xl font-bold text-white mt-2">{value}</div><div className="text-[9px] text-slate-600 mt-1">{label}</div></div>)}</div><div className="flex flex-wrap gap-2 mt-6">{links.map(({label,value,icon:Icon})=><a key={label} href={safeUrl(value)} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-xl border border-white/7 text-xs text-slate-300 flex items-center gap-2"><Icon className="w-4 h-4"/>{label}<ExternalLink className="w-3 h-3"/></a>)}</div><div className="mt-6 pt-5 border-t border-white/5 text-[10px] text-slate-600 flex flex-wrap gap-4"><span className="flex items-center gap-1"><ShieldCheck className="w-3 h-3"/>Activity metrics come from this DevMentor account.</span><span>{preferences.privateProfile?'This profile is currently marked private.':'This profile is marked public-ready but is not automatically published.'}</span></div></section>}
  </div>;
};
