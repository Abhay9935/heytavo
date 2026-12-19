import { ArrowDown, ArrowRight, Blocks, Compass, Rocket, Route } from 'lucide-react';

const stages = [
  { id: 'plan', label: 'Idea', example: 'Share my portfolio', icon: Compass },
  { id: 'build', label: 'Blueprint', example: '/work → Project gallery', icon: Blocks },
  { id: 'ship', label: 'First task', example: 'List published projects', icon: Rocket },
];

export function EngineerHero({ onOpen }: { onOpen: () => void }) {
  return (
    <section className="engineer-hero" aria-labelledby="landing-hero-title" id="top">
      <picture className="engineer-poster">
        <source media="(max-aspect-ratio: 4/5)" srcSet="/engineer/horizon-portrait.webp" />
        <img src="/engineer/horizon.webp" alt="" width="2560" height="1600" fetchPriority="high" />
      </picture>
      <div className="engineer-copy engineer-wrap">
        <div className="engineer-eyebrow"><Route size={15} aria-hidden="true" /> Idea → Blueprint → First task</div>
        <h1 id="landing-hero-title">Turn your app idea into a build plan.</h1>
        <p>Describe what you want to build. Get a map of your pages, the data they need and a first task you can test.</p>
        <div className="engineer-actions">
          <button className="engineer-button" type="button" onClick={onOpen}>Start a project <ArrowRight size={18} aria-hidden="true" /></button>
          <a className="engineer-secondary" href="#workflow">See how it works <ArrowDown size={17} aria-hidden="true" /></a>
        </div>
      </div>
      <nav className="engineer-orbit" aria-label="Portfolio example · Jump to a project stage">
        {stages.map(({ id, label, example, icon: Icon }) => <a key={id} href={`#${id}`}>
          <span><Icon size={16} aria-hidden="true" /> {label}</span><strong>{example}</strong>
        </a>)}
      </nav>
    </section>
  );
}
