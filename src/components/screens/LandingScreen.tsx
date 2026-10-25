import React from 'react';
import '../../styles/landing.css';
import type { ScreenId } from '../../types/blueprint';
import { LandingNav } from '../landing/LandingNav';
import { HeroSection } from '../landing/HeroSection';
import { IdeaDemo } from '../landing/IdeaDemo';
import { DeveloperPipeline } from '../landing/DeveloperPipeline';
import { ProductShowcase } from '../landing/ProductShowcase';
import { MentorDemo, RepositorySection } from '../landing/MentorGrowthRepo';
import { FinalCTA } from '../landing/FinalCTA';
import { ProblemSection } from '../landing/ProblemSection';

interface LandingScreenProps { onNavigate:(screen:ScreenId)=>void; }

export const LandingScreen:React.FC<LandingScreenProps>=({onNavigate})=>{
  const navigate=(screen:ScreenId)=>onNavigate(screen);
  return <div className="devmentor-landing min-h-screen text-slate-100 relative overflow-hidden">
    <div className="landing-noise" aria-hidden="true"/>
    <LandingNav onNavigate={onNavigate}/>
    <HeroSection onNavigate={onNavigate}/>
    <ProblemSection/>
    <DeveloperPipeline onNavigate={navigate}/>
    <IdeaDemo onNavigate={navigate}/>
    <ProductShowcase onNavigate={navigate}/>
    <MentorDemo onNavigate={navigate}/>
    <RepositorySection onNavigate={navigate}/>
    <FinalCTA onNavigate={onNavigate}/>
  </div>;
};
