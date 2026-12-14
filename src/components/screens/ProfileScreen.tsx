import { userFacingError } from '../../utils/userFacingError';
import SpotlightCard from '../bits/SpotlightCard';
import '../../styles/account.css';
import { Avatar } from '../ui/Avatar';
import { storage } from '../../utils/browserStorage';
import { useEffect, useState } from 'react';
import {
  BriefcaseBusiness,
  Download,
  ExternalLink,
  FileText,
  Github,
  Globe,
  Linkedin,
  Lock,
  MapPin,
  Eye,
  Pencil,
  Printer,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../../firebase/authContext';
import type { Project, ScreenId } from '../../types/blueprint';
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

const fieldClass='w-full min-w-0 mt-1.5 rounded-xl bg-ui-inset border border-ui-line px-3 py-2.5 text-xs text-ui-ink placeholder:text-ui-muted focus:border-ui-accent/25';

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
    <div className="flex items-center justify-between"><span className="text-xs text-ui-muted">{label}</span><span className="text-xs text-ui-muted">{values.length}/{limit}</span></div>
    <div className="flex gap-2 mt-1.5"><input aria-label={label} value={input} onChange={(e)=>setInput(e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter'){e.preventDefault();add();}}} placeholder={placeholder} className="min-w-0 flex-1 rounded-xl bg-ui-inset border border-ui-line px-3 py-2.5 text-xs text-ui-ink placeholder:text-ui-muted"/><button type="button" onClick={add} className="px-3 rounded-xl border border-ui-accent/25 text-xs text-ui-accent">Add</button></div>
    <div className="flex flex-wrap gap-2 mt-2">{values.map((item)=><button type="button" key={item} onClick={()=>onChange(values.filter((value)=>value!==item))} className="px-2.5 py-1 rounded-lg bg-ui-accent-tint border border-ui-accent/25 text-xs text-ui-accent" aria-label={`Remove ${item}`}>{item} ×</button>)}</div>
  </div>;
};

export const ProfileScreen: React.FC<{ projects:Project[]; activeProject:Project; onNavigate:(screen:ScreenId)=>void }> = ({ projects, activeProject, onNavigate }) => {
  const { user } = useAuth();
  const [profile,setProfile]=useState<DeveloperProfileData>(defaultDeveloperProfile);
  const [preferences,setPreferences]=useState<DeveloperPreferences>(defaultDeveloperPreferences);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState('');
  const [profileLoading,setProfileLoading]=useState(true);
  const [loadFailed,setLoadFailed]=useState(false);
  const [loadAttempt,setLoadAttempt]=useState(0);
  const [preview,setPreview]=useState(false);
  const [section, setSection] = useState('Identity');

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
      setNotice('Profile saved to your account.');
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
    };
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');anchor.href=url;anchor.download='heytavo-developer-profile.json';anchor.click();URL.revokeObjectURL(url);
  };

  const location=[profile.city,profile.country].filter(Boolean).join(', ');
  const joined=user?.metadata?.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}) : '';
  const displayName=profile.fullName || user?.displayName || 'HeyTavo Builder';
  const displayPhoto=safeUrl(profile.photoUrl) || user?.photoURL || '';
  const completenessFields=[displayName,profile.headline,profile.bio,profile.role,profile.organization,profile.focusAreas.length,profile.programmingLanguages.length,profile.techStack.length,profile.githubUrl,profile.portfolioUrl];
  const completeness=Math.round((completenessFields.filter(Boolean).length/completenessFields.length)*100);

  const links=[
    {label:'GitHub',value:profile.githubUrl,icon:Github},
    {label:'LinkedIn',value:profile.linkedinUrl,icon:Linkedin},
    {label:'Portfolio',value:profile.portfolioUrl,icon:Globe},
    {label:'Resume',value:profile.resumeUrl,icon:FileText},
  ].filter((item)=>safeUrl(item.value));

  return <div className="account-page max-w-6xl mx-auto pb-16 space-y-5">
    {profileLoading && <p role="status" className="text-sm text-ui-muted">Loading profile…</p>}
    {loadFailed && <div role="alert" className="text-sm text-ui-warning">Profile could not be loaded. <button className="underline" onClick={() => setLoadAttempt(value => value+1)}>Retry profile</button></div>}
    <header className="account-heading">
      <div>
        <h1>{preview ? 'Portfolio preview' : 'Developer profile'}</h1>
        <p>{preview ? 'Only you can see this preview.' : 'Manage your details, skills and professional links.'}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setPreview(!preview)} className="app-control">
          {preview ? <><Pencil size={15}/> Edit profile</> : <><Eye size={15}/> Preview profile</>}
        </button>
        {preview ? <button onClick={() => window.print()} className="app-control app-control-primary"><Printer size={15}/> Print / PDF</button>
          : <button onClick={save} disabled={saving || profileLoading || loadFailed} className="app-control app-control-primary disabled:opacity-50">
            <Save size={15}/>{saving ? 'Saving…' : 'Save profile'}
          </button>}
      </div>
    </header>
    {notice && <p role="status" className="account-notice">{notice}</p>}
    <div className="account-layout profile-layout">
      <aside className="space-y-4">
        <SpotlightCard className="account-panel identity-card" spotlightColor="#9672ff">
          <div className="identity-cover" aria-hidden="true"/>
          <Avatar src={displayPhoto} label={displayName} className="identity-photo" />
          <h2>{displayName}</h2>
          {profile.headline && <p className="text-sm text-ui-body mt-1">{profile.headline}</p>}
          <div className="identity-info">
            {(profile.role || profile.organization) && <span><BriefcaseBusiness size={14}/>{[profile.role,profile.organization].filter(Boolean).join(' · ')}</span>}
            {location && <span><MapPin size={14}/>{location}</span>}
            {joined && <span>Joined {joined}</span>}
          </div>
          {!preview && <>
            <div className="flex items-center justify-between text-xs text-ui-body mt-5"><span>Profile completeness</span><strong>{completeness}%</strong></div>
            <div className="profile-track"><div style={{width: completeness + '%'}}/></div>
            <button type="button" onClick={() => setPreferences(prev => ({...prev, privateProfile: !prev.privateProfile}))}
              role="switch" aria-checked={preferences.privateProfile} aria-label="Private profile" className="privacy-toggle">
              {preferences.privateProfile ? <><Lock size={15}/> Private profile</> : <><Globe size={15}/> Public-ready profile</>}
              <span/>
            </button>
            <p className="text-xs text-ui-muted text-left leading-relaxed">Your profile stays unpublished until you choose to share it.</p>
          </>}
        </SpotlightCard>
        {!preview && <div className="flex flex-wrap gap-2">
          <button onClick={exportProfile} className="app-control"><Download size={14}/>Export data</button>
          <button onClick={() => window.print()} className="app-control"><Printer size={14}/>Print / PDF</button>
        </div>}
        {links.length > 0 && <section className="account-panel">
          <h2>Professional links</h2>
          <div className="mt-3 space-y-2">{links.map(({label,value,icon:Icon}) =>
            <a key={label} href={safeUrl(value)} target="_blank" rel="noreferrer" className="rounded-xl border border-ui-line p-3 flex items-center gap-2 text-sm text-ui-body hover:bg-ui-hover">
              <Icon size={16}/>{label}<ExternalLink size={14} className="ml-auto"/>
            </a>)}</div>
        </section>}
      </aside>
      <div className="min-w-0 space-y-4">
        {!preview && <nav aria-label="Profile sections" className="account-tabs">
          {['Identity', 'Skills & links', 'Communication'].map(label =>
            <button key={label} aria-pressed={section === label} onClick={() => setSection(label)}>{label}</button>)}
        </nav>}
    {!preview && section === 'Identity' && <section className="account-panel">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-ui-ink">Identity & professional details</h2><p className="text-xs text-ui-muted mt-1">Your email comes from your sign-in account.</p></div><UserRound className="w-5 h-5 text-ui-accent"/></div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-5 gap-y-4 mt-5">
        <label><span className="text-xs text-ui-muted">Full name *</span><input value={profile.fullName} onChange={(e)=>setProfile((prev)=>({...prev,fullName:e.target.value}))} maxLength={100} placeholder="Your full name" className={fieldClass}/></label>
        <label><span className="text-xs text-ui-muted">Email (from Google Sign-In)</span><input value={user?.email || ''} readOnly className={`${fieldClass} opacity-60 cursor-not-allowed`}/></label>
        <label><span className="text-xs text-ui-muted">Professional headline *</span><input value={profile.headline} onChange={(e)=>setProfile((prev)=>({...prev,headline:e.target.value}))} maxLength={120} placeholder="AI student · Full-stack developer" className={fieldClass}/></label>
        <label><span className="text-xs text-ui-muted">Current role *</span><input value={profile.role} onChange={(e)=>setProfile((prev)=>({...prev,role:e.target.value}))} maxLength={80} placeholder="Student, Developer, Designer…" className={fieldClass}/></label>
        <label><span className="text-xs text-ui-muted">College / organization</span><input value={profile.organization} onChange={(e)=>setProfile((prev)=>({...prev,organization:e.target.value}))} maxLength={120} placeholder="College, university, company…" className={fieldClass}/></label>
        <label><span className="text-xs text-ui-muted">Profile photo URL</span><input value={profile.photoUrl} onChange={(e)=>setProfile((prev)=>({...prev,photoUrl:e.target.value}))} maxLength={500} placeholder="Leave blank to use Google photo" className={fieldClass}/></label>
        <label><span className="text-xs text-ui-muted">City (optional)</span><input value={profile.city} onChange={(e)=>setProfile((prev)=>({...prev,city:e.target.value}))} maxLength={80} placeholder="City" className={fieldClass}/></label>
        <label><span className="text-xs text-ui-muted">Country (optional)</span><input value={profile.country} onChange={(e)=>setProfile((prev)=>({...prev,country:e.target.value}))} maxLength={80} placeholder="Country" className={fieldClass}/></label>
        <label className="xl:col-span-2"><span className="text-xs text-ui-muted">Bio / About me *</span><textarea value={profile.bio} onChange={(e)=>setProfile((prev)=>({...prev,bio:e.target.value}))} maxLength={800} placeholder="Describe your interests, goals, experience, and the kind of developer you are becoming…" className="w-full min-h-[130px] mt-1.5 rounded-xl bg-ui-inset border border-ui-line p-3 text-xs text-ui-ink placeholder:text-ui-muted"/></label>
      </div>
    </section>}

    {!preview && section === 'Skills & links' && <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <section className="account-panel space-y-5"><div><h2 className="text-sm font-bold text-ui-ink">Developer skills & stack</h2><p className="text-xs text-ui-muted mt-1">Use tags for the technologies and areas you want visible on your developer profile.</p></div><ChipEditor label="Primary focus areas *" values={profile.focusAreas} placeholder="AI, Backend, DSA…" limit={12} onChange={(focusAreas)=>setProfile((prev)=>({...prev,focusAreas}))}/><ChipEditor label="Programming languages" values={profile.programmingLanguages} placeholder="Python, JavaScript, Java…" limit={16} onChange={(programmingLanguages)=>setProfile((prev)=>({...prev,programmingLanguages}))}/><ChipEditor label="Tech stack" values={profile.techStack} placeholder="React, Firebase, Node.js…" limit={20} onChange={(techStack)=>setProfile((prev)=>({...prev,techStack}))}/></section>
      <section className="account-panel"><div><h2 className="text-sm font-bold text-ui-ink">Portfolio & professional links</h2><p className="text-xs text-ui-muted mt-1">Add only links you want attached to your developer identity.</p></div><div className="grid grid-cols-1 gap-4 mt-5"><label><span className="text-xs text-ui-muted">GitHub</span><input value={profile.githubUrl} onChange={(e)=>setProfile((prev)=>({...prev,githubUrl:e.target.value}))} placeholder="https://github.com/username" className={fieldClass}/></label><label><span className="text-xs text-ui-muted">LinkedIn</span><input value={profile.linkedinUrl} onChange={(e)=>setProfile((prev)=>({...prev,linkedinUrl:e.target.value}))} placeholder="https://linkedin.com/in/..." className={fieldClass}/></label><label><span className="text-xs text-ui-muted">Portfolio / website</span><input value={profile.portfolioUrl} onChange={(e)=>setProfile((prev)=>({...prev,portfolioUrl:e.target.value}))} placeholder="https://your-site.com" className={fieldClass}/></label><label><span className="text-xs text-ui-muted">Resume link</span><input value={profile.resumeUrl} onChange={(e)=>setProfile((prev)=>({...prev,resumeUrl:e.target.value}))} placeholder="Google Drive, portfolio PDF, etc." className={fieldClass}/></label></div></section>
    </div>}

    {!preview && section === 'Communication' && <section className="account-panel"><div className="flex flex-col md:flex-row md:items-center justify-between gap-4"><div><h2 className="text-sm font-bold text-ui-ink">Communication</h2><p className="text-xs text-ui-muted mt-1">Review the alerts connected to your account.</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>onNavigate('whats_new')} className="px-3 py-2.5 rounded-xl border border-ui-accent/25 text-xs text-ui-accent-secondary">What's New</button><button onClick={()=>onNavigate('settings')} className="px-3 py-2.5 rounded-xl border border-ui-accent/25 text-xs text-ui-accent">Manage settings →</button></div></div><div className="grid sm:grid-cols-3 gap-3 mt-5"><div className="rounded-xl border border-ui-line bg-ui-inset p-4"><div className="text-xs text-ui-muted">Email</div><div className="text-xs text-ui-body mt-1 break-all">{user?.email||'Not available'}</div></div><div className="rounded-xl border border-ui-line bg-ui-inset p-4"><div className="text-xs text-ui-muted">Important notices</div><div className={`text-xs font-semibold mt-1 ${preferences.notificationImportant&&preferences.emailImportant?'text-ui-success':'text-ui-warning'}`}>{preferences.notificationImportant?'In-app enabled':'In-app disabled'} · {preferences.emailImportant?'Email enabled':'Email disabled'}</div></div><div className="rounded-xl border border-ui-line bg-ui-inset p-4"><div className="text-xs text-ui-muted">Product updates</div><div className={`text-xs font-semibold mt-1 ${preferences.emailProductUpdates?'text-ui-success':'text-ui-muted'}`}>{preferences.notificationProductUpdates?'In-app enabled':'In-app disabled'} · {preferences.emailProductUpdates?'Email opted in':'Email off'}</div></div></div></section>}


        {preview && <section className="account-panel">
          <h2 className="flex items-center gap-2"><Sparkles size={17} className="text-ui-accent" /> About me</h2>
          <p className="text-sm text-ui-body leading-relaxed whitespace-pre-wrap mt-4">{profile.bio || 'Add a bio to introduce yourself.'}</p>
          <div className="flex flex-wrap gap-2 mt-4">{Array.from(new Set([...profile.focusAreas,...profile.programmingLanguages,...profile.techStack])).map(item =>
            <span key={item} className="px-2.5 py-1 rounded-lg bg-ui-accent-tint text-xs text-ui-accent">{item}</span>)}</div>
          <p className="mt-5 pt-4 border-t border-ui-line text-xs text-ui-muted flex items-center gap-2"><ShieldCheck size={15}/>{preferences.privateProfile ? 'Private profile' : 'Public-ready profile'}</p>
        </section>}
        <section className="account-panel"><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-ui-ink">Projects portfolio</h2><p className="text-xs text-ui-muted mt-1">Recent projects and roadmap progress.</p></div><button onClick={()=>onNavigate('projects')} className="text-xs text-ui-accent">Manage projects →</button></div><div className="grid md:grid-cols-2 gap-3 mt-4">{projects.slice(0,6).map((project)=>{const percent=roadmapPercent(project);const current=project.id===activeProject.id;return <button key={project.id} onClick={()=>onNavigate('projects')} className={`text-left rounded-2xl p-4 border ${current?'border-ui-accent/25 bg-ui-accent-tint':'border-ui-line bg-ui-inset'}`}><div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wider text-ui-muted">{current?'Current project':'Project'}</span><span className="text-xs text-ui-accent-secondary">{percent}%</span></div><h3 className="text-sm font-bold text-ui-ink mt-2">{project.title}</h3><p className="text-xs text-ui-muted mt-1 line-clamp-2">{project.appIdea}</p><div className="h-1.5 rounded-full bg-ui-inset mt-3 overflow-hidden"><div className="h-full bg-gradient-to-r from-ui-solid to-ui-solid" style={{width:`${percent}%`}}/></div><div className="text-xs text-ui-muted mt-3">{project.blueprint.overview.recommendedStack.frontend}</div></button>;})}</div>          {!projects.length && <p className="text-sm text-ui-muted">Create a project to feature it here.</p>}
        </section>
      </div>
    </div>
  </div>;
};
