import React from 'react';
import { Layers, Sparkles } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { MagneticButton } from './LandingPrimitives';

export const FinalCTA:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
 const explore=()=>document.getElementById('product')?.scrollIntoView({behavior:'smooth'});
 return <><section className="landing-final-cta"><div className="landing-final-orb"/><div className="landing-container landing-final-inner"><div className="landing-eyebrow">DEVMENTOR AI / BUILD SYSTEM</div><Sparkles className="w-7 h-7 text-violet-300 mx-auto mt-7"/><h2>Your next idea deserves more than a chatbot.</h2><h3>Build it with an AI developer system.</h3><p>Architect. Build. Learn. Test. Secure. Deploy. Grow.</p><div className="landing-final-actions"><MagneticButton onClick={()=>onNavigate('create_project')}>Start Building</MagneticButton><MagneticButton onClick={explore} variant="secondary">Explore DevMentor</MagneticButton></div></div></section><footer className="landing-footer"><div className="landing-container landing-footer-inner"><div className="flex items-center gap-2"><span className="landing-brand-mark"><Layers className="w-4 h-4"/><i/></span><strong>DevMentor AI</strong><span>· Developer Operating System</span></div><div className="landing-footer-links"><button onClick={()=>onNavigate('architecture_spec')}>Architecture</button><button onClick={()=>onNavigate('ai_copilot')}>Mentor AI</button><button onClick={()=>onNavigate('learn')}>Learn</button><button onClick={()=>onNavigate('practice')}>Practice</button></div></div></footer></>;
};
