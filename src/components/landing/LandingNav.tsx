import { ArrowUpRight } from 'lucide-react';
import { DevMentorLogo } from '../brand/DevMentorLogo';
import { tourGroups } from './tourContent';

export function LandingNav({ onOpen, onPlan }: { onOpen: () => void; onPlan: () => void }) {
  return <nav className="engineer-nav" aria-label="Landing navigation">
    <div className="engineer-wrap engineer-nav-inner">
      <a className="engineer-brand" href="#top" aria-label="HeyTavo home"><DevMentorLogo variant="full" size="sm" decorative /></a>
      <div className="engineer-nav-links">
        {tourGroups.map(({ id, label }) => <a href={`#${id}`} key={id}>{label}</a>)}
      </div>
      <a className="engineer-nav-tour" href="#workflow">Tour</a>
      <button type="button" className="engineer-nav-plan" onClick={onPlan}>Plan my project</button>
      <button type="button" className="engineer-nav-workspace" onClick={onOpen}>Open workspace <ArrowUpRight size={15} aria-hidden="true" /></button>
    </div>
  </nav>;
}
