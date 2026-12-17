import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Blocks, Check, ChevronDown, Compass, FolderKanban, LayoutPanelTop, Rocket, type LucideIcon } from 'lucide-react';
import { screenRegistry } from '../../navigation/screenRegistry';
import type { ScreenId } from '../../types/blueprint';
import { milestones, portfolio, screenDemos, tourGroups, utilityDemos, type TourFeature } from './tourContent';
import SpotlightCard from '../bits/SpotlightCard';
import { WorkflowChart } from '../WorkflowChart';
import { BuildLoopDemo } from './BuildLoopDemo';
import { WorkspacePreview } from './WorkspacePreview';

const icons: Record<(typeof tourGroups)[number]['id'], LucideIcon> = { plan: Compass, build: Blocks, ship: Rocket, workspace: FolderKanban };
const isUtility = (feature: TourFeature): feature is keyof typeof utilityDemos => Object.hasOwn(utilityDemos, feature);
const getLabel = (feature: TourFeature) => isUtility(feature) ? utilityDemos[feature].label : screenRegistry[feature].title;

function FeatureGroup({ group, onNavigate }: { group: (typeof tourGroups)[number]; onNavigate: (screen: ScreenId) => void }) {
  const [feature, setFeature] = useState<TourFeature>(group.features[0]);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const legacySection = () => {
      const target = group.id === 'build' && location.hash === '#mentor-demo' ? 'ai_copilot' :
        group.id === 'ship' && location.hash === '#repository' ? 'repository_health' : null;
      if (target) {
        setFeature(target);
        setRevealed(false);
      }
    };
    legacySection();
    window.addEventListener('hashchange', legacySection);
    return () => window.removeEventListener('hashchange', legacySection);
  }, [group.id]);
  const Icon = icons[group.id];
  const sample = isUtility(feature) ? utilityDemos[feature] : screenDemos[feature];
  return <section className="engineer-group" id={group.id} aria-labelledby={`${group.id}-title`} data-tour-group={group.id}>
    {group.id === 'build' && <span id="mentor-demo" className="engineer-route-anchor" />}
    {group.id === 'ship' && <span id="repository" className="engineer-route-anchor" />}
    <div className="engineer-group-heading">
      <span className="engineer-kicker"><Icon size={19} aria-hidden="true" /> {group.label}</span>
      <h2 id={`${group.id}-title`}>{group.heading}</h2>
      <p>{group.description}</p>
    </div>
    {group.id === 'build' && <BuildLoopDemo />}
    <SpotlightCard className="engineer-demo" spotlightColor="#9a89ff" intensity={0.18}>
      <div className="engineer-demo-bar"><span><LayoutPanelTop size={16} /> {portfolio.name}</span><span>Read-only demo</span></div>
      <div className="engineer-demo-main">
        <div className="engineer-demo-list" aria-label={`${group.label} features`}>
          {group.features.map((item) => <button
            key={item} type="button" aria-pressed={item === feature} data-tour-feature={item}
            aria-controls={`${group.id}-preview`}
            onClick={() => { setFeature(item); setRevealed(false); }}
          >{getLabel(item)}</button>)}
        </div>
        <div className="engineer-demo-preview" id={`${group.id}-preview`}>
          <h3>{getLabel(feature)}</h3>
          <div className="engineer-demo-action">
            <p>{sample.input}</p>
            <button type="button" className="engineer-demo-button" aria-expanded={revealed} aria-controls={`${group.id}-result`} onClick={() => setRevealed((open) => !open)}>
              {sample.action}<ChevronDown size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="engineer-demo-result" id={`${group.id}-result`} aria-live="polite">
            {revealed && <div className="engineer-demo-output"><h4><Check size={16} aria-hidden="true" />{sample.output}</h4>
              <ul>{sample.details.map((line) => <li key={line}>{line}</li>)}</ul>
            </div>}
          </div>
          {!isUtility(feature) && <button className="engineer-route-link" onClick={() => onNavigate(feature)} type="button">
            Open {feature === 'ai_copilot' ? 'AI mentor' : getLabel(feature)} in HeyTavo <ArrowUpRight size={16} aria-hidden="true" />
          </button>}
        </div>
      </div>
    </SpotlightCard>
  </section>;
}

export function FeatureTour({ onNavigate }: { onNavigate: (screen: ScreenId) => void }) {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-tour-group]'));
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setCurrent(sections.find((section) => visible.has(section))?.id ?? '');
    }, { rootMargin: '-100px 0px -110px 0px' });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  return <div className="engineer-tour" id="workflow" tabIndex={-1}>
    <div className="engineer-wrap" id="workflow-chart"><WorkflowChart /></div>
    <section className="engineer-tour-intro engineer-wrap" aria-labelledby="tour-title">
      <div>
        <h2 id="tour-title">From idea to <em>launch.</em></h2>
        <p>Explore Studio North, a sample portfolio project. See how a failed check guides the next change.</p>
      </div>
      <div className="engineer-static-summary">
        <ol>{milestones.map((step) => <li key={step.title}><strong>{step.title}</strong><span>{step.detail}</span></li>)}</ol>
        <WorkspacePreview aspect={1.58} className="engineer-static-preview" />
      </div>
    </section>
    <nav className="engineer-tour-nav" aria-label="Tour sections">
      <div className="engineer-wrap">
        {tourGroups.map((group) => <a key={group.id} aria-current={current === group.id ? 'location' : undefined} href={`#${group.id}`}>{group.label}</a>)}
        <button type="button" className="engineer-nav-plan" onClick={() => onNavigate('create_project')}>
          Plan my project <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
    <div className="engineer-wrap">{tourGroups.map((group) => <FeatureGroup group={group} key={group.id} onNavigate={onNavigate} />)}</div>
  </div>;
}
