import { useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { DevMentorLogo } from '../brand/DevMentorLogo';

export function LandingNav({ onOpen }: { onOpen: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  return <nav
    className="engineer-nav"
    aria-label="Landing navigation"
    onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
    }}
    onKeyDown={(event) => {
      if (expanded && event.key === 'Escape') {
        setExpanded(false);
        toggle.current?.focus();
      }
    }}
  >
    <div className="engineer-wrap engineer-nav-inner">
      <a className="engineer-brand" href="#top" aria-label="HeyTavo home" onClick={() => setExpanded(false)}>
        <DevMentorLogo variant="full" size="sm" decorative />
      </a>
      <button
        ref={toggle}
        className="engineer-menu"
        type="button"
        aria-label="Navigation menu"
        aria-controls="landing-links"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? <X size={22} /> : <Menu size={22} />}
      </button>
      <div className="engineer-nav-links" id="landing-links" data-open={expanded} onClick={() => setExpanded(false)}>
        <a href="#workflow">Product tour</a>
        <a href="#mentor-demo">AI mentor</a>
        <a href="#repository">Repository health</a>
        <a href="#faq">FAQ</a>
      </div>
      <button type="button" className="engineer-nav-workspace" onClick={onOpen}>
        Open workspace <ArrowUpRight size={16} aria-hidden="true" />
      </button>
    </div>
  </nav>;
}
