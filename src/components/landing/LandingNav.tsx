import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { DevMentorLogo } from '../brand/DevMentorLogo';

const anchors = [
  ['product','Product'],['architecture-preview','Architecture'],['mentor-demo','Mentor AI'],['growth','Learn'],['growth','Practice'],
] as const;

export const LandingNav: React.FC<{ onNavigate:(screen:ScreenId)=>void }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [scrolled,setScrolled] = useState(false);
  const [open,setOpen] = useState(false);
  useEffect(()=>{
    const update=()=>setScrolled(window.scrollY>24);
    update(); window.addEventListener('scroll',update,{passive:true});
    return()=>window.removeEventListener('scroll',update);
  },[]);
  const jump=(id:string)=>{document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'});setOpen(false);};
  return <nav className={`landing-nav ${scrolled?'is-scrolled':''}`} aria-label="Landing navigation">
    <div className="landing-container landing-nav-inner">
      <button onClick={()=>{onNavigate('landing');window.scrollTo({top:0,behavior:'smooth'});}} className="landing-brand" aria-label="DevMentor AI home">
        <DevMentorLogo variant="full" size="sm" decorative />
      </button>
      <div className="landing-nav-center">{anchors.map(([id,label])=><button key={`${id}-${label}`} onClick={()=>jump(id)}>{label}</button>)}</div>
      <div className="landing-nav-actions">
        {!user && <button onClick={()=>onNavigate('login')} className="landing-nav-signin">Sign In</button>}
        {user && <button onClick={()=>onNavigate('dashboard')} className="landing-nav-signin">Workspace</button>}
        <button onClick={()=>onNavigate('create_project')} className="landing-nav-start">Start Building <span>→</span></button>
        <button onClick={()=>setOpen(v=>!v)} className="landing-nav-menu" aria-label="Toggle landing menu" aria-expanded={open}>{open?<X className="w-5 h-5"/>:<Menu className="w-5 h-5"/>}</button>
      </div>
      {open&&<div className="landing-mobile-menu">{anchors.map(([id,label])=><button key={`${id}-${label}`} onClick={()=>jump(id)}>{label}</button>)}{!user&&<button onClick={()=>onNavigate('login')}>Sign In</button>}<button onClick={()=>onNavigate('create_project')}>Start Building →</button></div>}
    </div>
  </nav>;
};
