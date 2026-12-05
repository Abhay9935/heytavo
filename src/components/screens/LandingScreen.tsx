import { useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';
import '../../styles/landing.css';
import type { ScreenId } from '../../types/blueprint';
import { DevMentorLogo } from '../brand/DevMentorLogo';
import { EngineerHero } from '../landing/EngineerHero';
import { FeatureTour } from '../landing/FeatureTour';
import { LandingNav } from '../landing/LandingNav';

export function LandingScreen({ onNavigate }: { onNavigate: (screen: ScreenId) => void }) {
  useEffect(() => {
    if (!location.hash) return;
    const frame = requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, []);

  const navigate = (screen: ScreenId) => {
    // Section anchors belong to the landing page. Keep workspace URLs canonical.
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    onNavigate(screen);
  };

  const open = () => navigate('dashboard');
  return <div className="engineer-landing">
    <a className="engineer-keyboard-skip" href="#workflow">Skip animation</a>
    <LandingNav onPlan={() => navigate('create_project')} onOpen={open} />
    <EngineerHero onOpen={() => navigate('create_project')} />
    <FeatureTour onNavigate={navigate} />
    <section className="engineer-final engineer-wrap" aria-labelledby="engineer-final-title">
      <div>
        <h2 id="engineer-final-title">Ready to build?</h2>
        <p>Start with an idea and turn it into a plan you can ship.</p>
      </div>
      <button className="engineer-button" type="button" onClick={() => navigate('create_project')}>Build your first project <ArrowUpRight size={19} aria-hidden="true" /></button>
    </section>
    <footer className="engineer-footer engineer-wrap">
      <DevMentorLogo variant="full" size="sm" />
      <a href="#top">Back to top ↑</a>
      <button type="button" onClick={open}>Open workspace</button>
    </footer>
  </div>;
}
