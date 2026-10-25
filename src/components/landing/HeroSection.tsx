import React from 'react';
import type { ScreenId } from '../../types/blueprint';
import { MagneticButton } from './LandingPrimitives';
import { DevMentorCore3D } from './DevMentorCore3D';

const pipeline=['IDEA','ARCHITECTURE','BUILD','TEST','SECURE','DEPLOY','GROW'];

export const HeroSection:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
  const explore=()=>document.getElementById('workflow')?.scrollIntoView({behavior:'smooth'});
  return <section className="landing-hero" aria-labelledby="landing-hero-title">
    <div className="landing-container landing-hero-grid">
      <div className="landing-hero-copy">
        <div className="landing-eyebrow landing-hero-eyebrow">AI LABORATORY · DEVELOPER OS · COMMAND CENTER</div>
        <h1 id="landing-hero-title"><span className="landing-hero-line">Build software</span><span className="landing-hero-line">with an AI</span><span className="landing-hero-line landing-hero-gradient">engineer.</span></h1>
        <p>For developers and learners: turn your idea into a project architecture, guided implementation, and a tested launch plan. Build with project-aware AI in one workspace.</p>
        <div className="landing-pipeline" aria-label="DevMentor development pipeline">{pipeline.map((item,i)=><React.Fragment key={item}><span>{item}</span>{i<pipeline.length-1&&<b aria-hidden="true">→</b>}</React.Fragment>)}</div>
        <div className="landing-hero-actions">
          <MagneticButton onClick={()=>onNavigate('create_project')}>Start Building</MagneticButton>
          <MagneticButton onClick={explore} variant="secondary">Explore DevMentor</MagneticButton>
          <MagneticButton onClick={()=>document.getElementById('idea-demo')?.scrollIntoView({behavior:'smooth'})} variant="ghost">See Live Workflow</MagneticButton>
        </div>
        <div className="landing-trust-chip"><span className="landing-live-dot"/><strong>REAL PRODUCT DATA</strong><span>Real flows · No fake metrics</span></div>
      </div>
      <div className="landing-core-stage"><DevMentorCore3D/></div>
    </div>
    <div className="landing-scroll-cue" aria-hidden="true"><span className="landing-scroll-line"><i/></span><b>SCROLL TO SYSTEM</b></div>
  </section>;
};
