import { ArrowDown, ArrowRight, Blocks, Compass, Rocket, Sparkles } from 'lucide-react';
import GradientText from '../bits/GradientText';

const stages = [
  { id: 'plan', label: 'Plan', icon: Compass },
  { id: 'build', label: 'Build', icon: Blocks },
  { id: 'ship', label: 'Ship', icon: Rocket },
];

export function EngineerHero({ onOpen }: { onOpen: () => void }) {
  return (
    <section className="engineer-hero" aria-labelledby="landing-hero-title" id="top">
      <picture className="engineer-poster">
        <source media="(max-aspect-ratio: 4/5)" srcSet="/engineer/horizon-portrait.webp" />
        <img src="/engineer/horizon.webp" alt="" width="2560" height="1600" fetchPriority="high" />
      </picture>
      <div className="engineer-copy engineer-wrap">
        <div className="engineer-eyebrow"><Sparkles size={15} aria-hidden="true" /> AI project planner</div>
        <h1 id="landing-hero-title">Build with <GradientText colors={['#93ccff', '#c3acff', '#edc7ff', '#a5afff']} scale={1.4} animationSpeed={12} followPointer>HeyTavo.</GradientText></h1>
        <p>Turn your idea into a project blueprint, then build it step by step with your AI mentor.</p>
        <div className="engineer-actions">
          <button className="engineer-button" type="button" onClick={onOpen}>Plan my project <ArrowRight size={18} aria-hidden="true" /></button>
          <a className="engineer-secondary" href="#workflow">See how it works <ArrowDown size={17} aria-hidden="true" /></a>
        </div>
      </div>
      <nav className="engineer-orbit" aria-label="Jump to a project stage">
        {stages.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`}>
          <Icon size={19} aria-hidden="true" /> {label}
        </a>)}
      </nav>
    </section>
  );
}
