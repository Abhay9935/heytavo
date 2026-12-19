import { useEffect } from 'react';
import { ArrowUp, ArrowRight, Plus } from 'lucide-react';
import '../../styles/landing.css';
import type { ScreenId } from '../../types/blueprint';
import { DevMentorLogo } from '../brand/DevMentorLogo';
import { EngineerHero } from '../landing/EngineerHero';
import { FeatureTour } from '../landing/FeatureTour';
import { LandingNav } from '../landing/LandingNav';

const questions = [
  {
    title: 'What do I need to get started?',
    answer: 'A sentence about what you want to make is enough. HeyTavo asks who it’s for, what it should do, and which features can wait. You can edit the plan as you go.',
  },
  {
    title: 'Can I plan a project before signing in?',
    answer: 'Yes. You can answer the questions and review your blueprint as a guest. Sign in with Google to save it to your workspace and come back to it later.',
  },
  {
    title: 'What’s in a project blueprint?',
    answer: 'Your blueprint covers the first version of your app, including its pages, data, user roles, and technical choices. The implementation guide breaks that plan into tasks you can build and test.',
  },
  {
    title: 'Can I use my own coding tools?',
    answer: 'Yes. Choose your build tool when you review the plan. You can copy the project brief or a task prompt into your editor and track progress in HeyTavo.',
  },
];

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
    <a className="engineer-keyboard-skip" href="#workflow">Skip to product tour</a>
    <LandingNav onOpen={open} />
    <EngineerHero onOpen={() => navigate('create_project')} />
    <FeatureTour onNavigate={navigate} />
    <section className="engineer-faq engineer-wrap" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Frequently asked <em>questions</em></h2>
      <div>{questions.map(({ title, answer }) => <details key={title}>
        <summary>{title}<Plus size={19} aria-hidden="true" /></summary>
        <p>{answer}</p>
      </details>)}</div>
    </section>
    <section className="engineer-final" aria-labelledby="engineer-final-title">
      <h2 id="engineer-final-title">Ready to <em>build?</em></h2>
      <button className="engineer-button" type="button" onClick={() => navigate('create_project')}>Build your first project <ArrowRight size={18} aria-hidden="true" /></button>
    </section>
    <footer className="engineer-footer engineer-wrap">
      <DevMentorLogo variant="full" size="sm" />
      <a href="/privacy" onClick={(event) => { event.preventDefault(); navigate('privacy'); }}>Privacy Policy</a>
      <a href="/terms" onClick={(event) => { event.preventDefault(); navigate('terms'); }}>Terms of Service</a>
      <a href="#top">Back to top <ArrowUp size={15} aria-hidden="true" /></a>
      <button type="button" onClick={open}>Open workspace</button>
    </footer>
  </div>;
}
