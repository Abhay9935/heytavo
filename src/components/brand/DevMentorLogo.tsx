import React, { useEffect, useRef } from 'react';

type LogoVariant = 'full' | 'icon' | 'flat' | 'hero' | 'mentor';
type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface DevMentorLogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  animated?: boolean;
  className?: string;
  decorative?: boolean;
  showOrbitLabels?: boolean;
  showTagline?: boolean;
}

const sizeClass: Record<LogoSize, string> = {
  xs: 'dm-logo-xs', sm: 'dm-logo-sm', md: 'dm-logo-md', lg: 'dm-logo-lg', xl: 'dm-logo-xl',
};

const Mark = ({ dimensional, decorative }: { dimensional: boolean; decorative: boolean }) => (
  <img
    className={`dm-logo-svg ${dimensional ? 'ht-logo-dimensional' : ''}`}
    src={dimensional ? '/brand/heytavo-3d.webp' : '/favicon.svg'}
    alt={decorative ? '' : 'HeyTavo'}
    draggable={false}
  />
);

export const DevMentorLogo: React.FC<DevMentorLogoProps> = ({ variant='icon', size='md', animated=false, className='', decorative=false, showOrbitLabels=false, showTagline=false }) => {
  const ref = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | undefined>(undefined);
  const targetRef = useRef({ rx:0, ry:0 });
  const isHero = variant === 'hero';
  useEffect(() => {
    if (!isHero || !animated) return;
    const onScroll = () => ref.current?.style.setProperty('--dm-logo-scroll', String(Math.min(window.scrollY / 500, 1)));
    onScroll(); window.addEventListener('scroll', onScroll, { passive:true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frameRef.current !== undefined) cancelAnimationFrame(frameRef.current);
    };
  }, [isHero, animated]);

  const applyPointer = () => {
    frameRef.current = undefined;
    const node = ref.current;
    if (!node) return;
    node.style.setProperty('--dm-logo-rx', `${targetRef.current.rx}deg`);
    node.style.setProperty('--dm-logo-ry', `${targetRef.current.ry}deg`);
  };
  const queuePointer = () => {
    if (frameRef.current === undefined) frameRef.current = requestAnimationFrame(applyPointer);
  };
  const pointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isHero || !animated || document.documentElement.classList.contains('manual-reduced-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.matchMedia('(pointer: coarse)').matches) return;
    const node=ref.current; if(!node) return; const rect=node.getBoundingClientRect();
    const x=Math.max(-.5,Math.min(.5,(event.clientX-rect.left)/rect.width-.5));
    const y=Math.max(-.5,Math.min(.5,(event.clientY-rect.top)/rect.height-.5));
    targetRef.current={ rx:-y*16, ry:x*16 };
    queuePointer();
  };
  const reset = () => { targetRef.current={rx:0,ry:0}; queuePointer(); };

  const full = variant === 'full';
  const labelledVariant = full || variant === 'mentor' ? 'HeyTavo' : undefined;
  const wrapperLabel = decorative ? undefined : labelledVariant;
  return <div ref={ref} className={`dm-logo ${sizeClass[size]} dm-logo-${variant} ${animated?'is-animated':''} ${className}`} onPointerMove={pointerMove} onPointerLeave={reset} role={wrapperLabel ? 'img' : undefined} aria-label={wrapperLabel}>
    {isHero && <><div className="dm-logo-hero-glow"/><span className="dm-logo-ring dm-ring-one"/><span className="dm-logo-ring dm-ring-two"/><span className="dm-logo-ring dm-ring-three"/><span className="dm-particle p1"/><span className="dm-particle p2"/><span className="dm-particle p3"/><span className="dm-particle p4"/></>}
    <div className="dm-logo-mark"><Mark dimensional={isHero} decorative={decorative || Boolean(labelledVariant)}/></div>
    {(full || variant === 'mentor') && <div className="dm-logo-wordmark"><strong>HeyTavo</strong>{full && showTagline && <small>Your AI Developer Operating System</small>}</div>}
    {isHero && showOrbitLabels && <div className="dm-logo-orbit-labels" aria-hidden="true"><span>Architecture</span><span>Code</span><span>AI</span><span>Security</span><span>Deploy</span><span>Learn</span></div>}
  </div>;
};

export const DevMentorLogoIcon: React.FC<{ className?: string }> = ({ className='' }) => <DevMentorLogo variant="icon" size="xs" decorative className={className} />;
