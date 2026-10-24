import React from 'react';
import '../../styles/landing.css';
import type { ScreenId } from '../../types/blueprint';
import { LandingNav } from '../landing/LandingNav';
import { HeroSection } from '../landing/HeroSection';
import { IdeaDemo } from '../landing/IdeaDemo';
import { DeveloperPipeline } from '../landing/DeveloperPipeline';
import { DeveloperUniverse } from '../landing/DeveloperUniverse';
import { SystemTerminal } from '../landing/SystemTerminal';
import { ArchitecturePreview } from '../landing/ArchitecturePreview';
import { ProductShowcase } from '../landing/ProductShowcase';
import { CapabilityMetrics, GrowthSection, MentorDemo, RepositorySection } from '../landing/MentorGrowthRepo';
import { FinalCTA } from '../landing/FinalCTA';

interface LandingScreenProps { onNavigate:(screen:ScreenId)=>void; }

export const LandingScreen:React.FC<LandingScreenProps>=({onNavigate})=>{
  const navigate=(screen:ScreenId)=>onNavigate(screen);
  return <div className="devmentor-landing min-h-screen text-slate-100 relative overflow-hidden">
    <div className="landing-noise" aria-hidden="true"/>
    <LandingNav onNavigate={onNavigate}/>
    <HeroSection onNavigate={onNavigate}/>
    <IdeaDemo onNavigate={navigate}/>
    <DeveloperPipeline onNavigate={navigate}/>
    <DeveloperUniverse onNavigate={navigate}/>
    <SystemTerminal onNavigate={navigate}/>
    <ArchitecturePreview onNavigate={navigate}/>
    <ProductShowcase onNavigate={navigate}/>
    <MentorDemo onNavigate={navigate}/>
    <GrowthSection onNavigate={navigate}/>
    <RepositorySection onNavigate={navigate}/>
    <CapabilityMetrics/>
    <FinalCTA onNavigate={onNavigate}/>
  </div>;
};
