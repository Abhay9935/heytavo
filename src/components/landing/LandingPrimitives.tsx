import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

export const SectionShell: React.FC<{
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ id, eyebrow, title, description, children, className = '' }) => (
  <section id={id} className={`landing-section scroll-mt-24 ${className}`}>
    <div className="landing-container">
      <div className="landing-section-heading">
        {eyebrow && <div className="landing-eyebrow">{eyebrow}</div>}
        <h2 className="landing-section-title">{title}</h2>
        {description && <p className="landing-section-copy">{description}</p>}
      </div>
      {children}
    </div>
  </section>
);

export const GlowCard: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = '', children, ...props }) => {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<number|undefined>(undefined);
  const pending = useRef({x:50,y:50});
  useEffect(()=>()=>{if(frame.current!==undefined)cancelAnimationFrame(frame.current);},[]);
  const apply = () => {
    frame.current=undefined;
    const node=ref.current;if(!node)return;const {x,y}=pending.current;
    node.style.setProperty('--landing-x',`${x}%`);node.style.setProperty('--landing-y',`${y}%`);
    node.style.setProperty('--landing-rx',`${(50-y)*.035}deg`);node.style.setProperty('--landing-ry',`${(x-50)*.045}deg`);
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||event.pointerType==='touch')return;
    const node=ref.current;if(!node)return;const rect=node.getBoundingClientRect();
    pending.current={x:((event.clientX-rect.left)/rect.width)*100,y:((event.clientY-rect.top)/rect.height)*100};
    if(frame.current===undefined)frame.current=requestAnimationFrame(apply);
  };
  const reset = () => { const node=ref.current;if(!node)return;node.style.setProperty('--landing-rx','0deg');node.style.setProperty('--landing-ry','0deg'); };
  return <div ref={ref} onPointerMove={move} onPointerLeave={reset} className={`landing-glow-card ${className}`} {...props}>{children}</div>;
};

export const Reveal: React.FC<{ children: React.ReactNode; className?: string; delay?: number }> = ({ children, className = '', delay = 0 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`landing-reveal ${visible ? 'is-visible' : ''} ${className}`}>{children}</div>;
};

export const MagneticButton: React.FC<{
  children: React.ReactNode;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  className?: string;
  ariaLabel?: string;
}> = ({ children, onClick, variant = 'primary', className = '', ariaLabel }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const move = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = ref.current;
    if (!node || event.pointerType === 'touch') return;
    const rect = node.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width / 2)) * 0.08;
    const dy = (event.clientY - (rect.top + rect.height / 2)) * 0.08;
    node.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  };
  const reset = () => { if (ref.current) ref.current.style.transform = ''; };
  return <button ref={ref} aria-label={ariaLabel} onClick={onClick} onPointerMove={move} onPointerLeave={reset} className={`landing-button landing-button-${variant} ${className}`}>{children}<ArrowRight className="w-4 h-4 landing-button-arrow" /></button>;
};
