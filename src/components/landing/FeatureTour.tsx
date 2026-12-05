import { useEffect, useState } from 'react';
import { ArrowRight, Blocks, Check, Compass, FolderKanban, LayoutPanelTop, Rocket, type LucideIcon } from 'lucide-react';
import { screenRegistry } from '../../navigation/screenRegistry';
import type { ScreenId } from '../../types/blueprint';
import { milestones, portfolio, screenDemos, tourGroups, utilityDemos, type TourFeature } from './tourContent';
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
      <span className="engineer-kicker"><Icon size={15} /> {group.label}</span>
      <h2 id={`${group.id}-title`}>{group.heading}</h2>
      <p>{group.description}</p>
    </div>
    <div className="engineer-demo">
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
          <span className="engineer-demo-path">Studio North / {getLabel(feature)}</span>
          <h3>{getLabel(feature)}</h3>
          <div className="engineer-demo-action">
            <p>{sample.input}</p>
            <button type="button" className="engineer-demo-button" aria-expanded={revealed} aria-controls={`${group.id}-result`} onClick={() => setRevealed((open) => !open)}>
              {sample.action}<ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="engineer-demo-result" id={`${group.id}-result`} aria-live="polite">
            {revealed && <div className="engineer-demo-output"><h4><Check size={16} aria-hidden="true" />{sample.output}</h4>
              <ul>{sample.details.map((line) => <li key={line}>{line}</li>)}</ul>
            </div>}
          </div>
          {!isUtility(feature) && <button className="engineer-route-link" onClick={() => onNavigate(feature)} type="button">
            Open {getLabel(feature)} in DevMentor <ArrowRight size={15} aria-hidden="true" />
          </button>}
        </div>
      </div>
    </div>
  </section>;
}

export function FeatureTour({ onNavigate }: { onNavigate: (screen: ScreenId) => void }) {
  return <div className="engineer-tour" id="workflow" tabIndex={-1}>
    <section className="engineer-tour-intro engineer-wrap" aria-labelledby="tour-title">
      <div>
        <span className="engineer-kicker">The project tour</span>
        <h2 id="tour-title">From a blank page<br />to a project blueprint.</h2>
        <p>Follow Studio North through the same tools you’ll use to plan, build, and release your own project.</p>
      </div>
      <div className="engineer-static-summary">
        <ol>{milestones.map((step) => <li key={step.title}><strong>{step.title}</strong><span>{step.detail}</span></li>)}</ol>
        <WorkspacePreview aspect={1.58} className="engineer-static-preview" />
      </div>
    </section>
    <nav className="engineer-tour-nav" aria-label="Tour sections">
      <div className="engineer-wrap">
        {tourGroups.map((group) => <a key={group.id} href={`#${group.id}`}>{group.label}</a>)}
      </div>
    </nav>
    <div className="engineer-wrap">{tourGroups.map((group) => <FeatureGroup group={group} key={group.id} onNavigate={onNavigate} />)}</div>
  </div>;
}
