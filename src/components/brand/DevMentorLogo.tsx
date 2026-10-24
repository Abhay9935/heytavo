import React, { useEffect, useId, useRef } from 'react';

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

const Mark: React.FC<{ flat?: boolean; decorative?: boolean }> = ({ flat = false, decorative = false }) => {
  const rawId = useId().replace(/:/g, '');
  const metal = `dm-metal-${rawId}`;
  const core = `dm-core-${rawId}`;
  const glow = `dm-glow-${rawId}`;
  return <svg className="dm-logo-svg" viewBox="0 0 128 128" role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : 'DevMentor AI'}>
    <defs>
      <linearGradient id={metal} x1="18" y1="12" x2="112" y2="116" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#f8fafc"/><stop offset=".18" stopColor="#a5b4fc"/><stop offset=".5" stopColor="#8b5cf6"/><stop offset=".76" stopColor="#22d3ee"/><stop offset="1" stopColor="#60a5fa"/></linearGradient>
      <radialGradient id={core}><stop stopColor="#fff"/><stop offset=".2" stopColor="#67e8f9"/><stop offset=".55" stopColor="#3b82f6"/><stop offset="1" stopColor="#8b5cf6" stopOpacity="0"/></radialGradient>
      <filter id={glow} x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <rect x="8" y="8" width="112" height="112" rx="30" className="dm-logo-shell"/>
    <path d="M31 25h30c28 0 45 15 45 39s-17 39-45 39H31V25Z" fill="none" stroke={flat ? '#8b5cf6' : `url(#${metal})`} strokeWidth="10" strokeLinejoin="round"/>
    <path d="M43 88V43l21 24 21-24v45" fill="none" stroke={flat ? '#22d3ee' : `url(#${metal})`} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
    {!flat && <><circle cx="64" cy="66" r="18" fill={`url(#${core})`} className="dm-logo-core-field"/><circle cx="64" cy="66" r="4.2" fill="#a5f3fc" filter={`url(#${glow})`} className="dm-logo-core"/><path d="M22 64h10M96 64h10M64 16v9M64 103v9" className="dm-logo-circuit"/><circle cx="22" cy="64" r="2.5" fill="#22d3ee"/><circle cx="106" cy="64" r="2.5" fill="#8b5cf6"/></>}
    {flat && <circle cx="64" cy="66" r="4" fill="#60a5fa"/>}
  </svg>;
};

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
  const flat = variant === 'flat';
  const labelledVariant = full ? 'DevMentor AI' : variant === 'mentor' ? 'Mentor AI' : undefined;
  const wrapperLabel = decorative ? undefined : labelledVariant;
  return <div ref={ref} className={`dm-logo ${sizeClass[size]} dm-logo-${variant} ${animated?'is-animated':''} ${className}`} onPointerMove={pointerMove} onPointerLeave={reset} role={wrapperLabel ? 'img' : undefined} aria-label={wrapperLabel}>
    {isHero && <><div className="dm-logo-hero-glow"/><span className="dm-logo-ring dm-ring-one"/><span className="dm-logo-ring dm-ring-two"/><span className="dm-logo-ring dm-ring-three"/><span className="dm-particle p1"/><span className="dm-particle p2"/><span className="dm-particle p3"/><span className="dm-particle p4"/></>}
    <div className="dm-logo-mark"><Mark flat={flat} decorative={decorative || Boolean(labelledVariant)}/></div>
    {(full || variant === 'mentor') && <div className="dm-logo-wordmark"><strong>{variant === 'mentor' ? 'Mentor AI' : 'DevMentor AI'}</strong>{full && showTagline && <small>Your AI Developer Operating System</small>}</div>}
    {isHero && showOrbitLabels && <div className="dm-logo-orbit-labels" aria-hidden="true"><span>Architecture</span><span>Code</span><span>AI</span><span>Security</span><span>Deploy</span><span>Learn</span></div>}
  </div>;
};

export const DevMentorLogoIcon: React.FC<{ className?: string }> = ({ className='' }) => <DevMentorLogo variant="icon" size="xs" decorative className={className} />;
