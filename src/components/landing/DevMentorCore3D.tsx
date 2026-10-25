import React, { useEffect, useId, useRef } from 'react';

const nodes = [
  ['Architecture','architecture'],
  ['Code','code'],
  ['Deploy','deploy'],
  ['Security','security'],
  ['Learn','learn'],
  ['AI','ai'],
] as const;

export const DevMentorCore3D:React.FC = () => {
  const metal = `core-metal-${useId().replace(/:/g,'')}`;
  const stageRef=useRef<HTMLDivElement>(null);
  const frameRef=useRef<number|undefined>(undefined);
  const targetRef=useRef({x:0,y:0});
  const reduced=()=>document.documentElement.classList.contains('manual-reduced-motion')||window.matchMedia('(prefers-reduced-motion: reduce)').matches||window.matchMedia('(pointer: coarse)').matches;
  const apply=()=>{frameRef.current=undefined;const node=stageRef.current;if(!node)return;node.style.setProperty('--core-rx',`${targetRef.current.y}deg`);node.style.setProperty('--core-ry',`${targetRef.current.x}deg`);};
  const move=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(reduced())return;
    const node=stageRef.current;if(!node)return;const rect=node.getBoundingClientRect();
    const px=Math.max(-1,Math.min(1,((event.clientX-rect.left)/rect.width-.5)*2));
    const py=Math.max(-1,Math.min(1,((event.clientY-rect.top)/rect.height-.5)*2));
    targetRef.current={x:px*6,y:py*-6};
    if(frameRef.current===undefined)frameRef.current=requestAnimationFrame(apply);
  };
  const reset=()=>{targetRef.current={x:0,y:0};if(frameRef.current===undefined)frameRef.current=requestAnimationFrame(apply);};
  useEffect(()=>()=>{if(frameRef.current!==undefined)cancelAnimationFrame(frameRef.current);},[]);
  useEffect(()=>{
    const node=stageRef.current;if(!node)return;
    let visible=true;
    const update=()=>{node.dataset.active=String(visible&&!document.hidden);if(document.hidden)reset();};
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();},{threshold:.1});
    observer.observe(node);document.addEventListener('visibilitychange',update);update();
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);};
  },[]);

  return <div ref={stageRef} className="dm-core-system" onPointerMove={move} onPointerLeave={reset} role="img" aria-label="Interactive three-dimensional DevMentor DM AI core">
    <div className="dm-core-beam" aria-hidden="true"/>
    <svg className="dm-core-network" viewBox="0 0 640 560" aria-hidden="true">
      <g><path d="M320 280 L320 54"/><path d="M320 280 L574 280"/><path d="M320 280 L510 454"/><path d="M320 280 L320 518"/><path d="M320 280 L66 280"/><path d="M320 280 L130 106"/></g>
      <g className="dm-core-network-points"><circle cx="320" cy="54" r="3"/><circle cx="574" cy="280" r="3"/><circle cx="510" cy="454" r="3"/><circle cx="320" cy="518" r="3"/><circle cx="66" cy="280" r="3"/><circle cx="130" cy="106" r="3"/></g>
    </svg>
    {nodes.map(([label,id])=><div key={id} className={`dm-core-node-label dm-core-node-${id}`} aria-hidden="true"><i/><span>{label}</span></div>)}
    <div className="dm-core-tilt">
      <div className="dm-core-float">
        <span className="dm-core-orbit dm-core-orbit-a"/><span className="dm-core-orbit dm-core-orbit-b"/><span className="dm-core-orbit dm-core-orbit-c"/>
        <span className="dm-core-particle p-a"/><span className="dm-core-particle p-b"/><span className="dm-core-particle p-c"/><span className="dm-core-particle p-d"/><span className="dm-core-particle p-e"/>
        <div className="dm-core-depth dm-core-depth-back" aria-hidden="true"/>
        <div className="dm-core-monogram">
          <svg className="dm-core-hero-mark" viewBox="0 0 160 160" aria-hidden="true">
            <defs>
              <linearGradient id={metal} x1="20" y1="12" x2="132" y2="148" gradientUnits="userSpaceOnUse"><stop stopColor="#f8fafc"/><stop offset=".16" stopColor="#b7d9f2"/><stop offset=".36" stopColor="#7788be"/><stop offset=".5" stopColor="#e0e7ff"/><stop offset=".66" stopColor="#9b87e3"/><stop offset=".84" stopColor="#67e8f9"/><stop offset="1" stopColor="#334e78"/></linearGradient>
            </defs>
            <g fill="none" strokeLinejoin="round" strokeLinecap="round">
              <g transform="translate(3 6)" stroke="#151d35"><path d="M34 29h38c34 0 54 19 54 51s-20 51-54 51H34V29Z" strokeWidth="14"/><path d="M49 109V53l28 32 28-32v56" strokeWidth="12"/></g>
              <g stroke={`url(#${metal})`}><path d="M34 29h38c34 0 54 19 54 51s-20 51-54 51H34V29Z" strokeWidth="11"/><path d="M49 109V53l28 32 28-32v56" strokeWidth="9"/></g>
              <path d="M35 28h37c22 0 37 8 46 22M49 108V54l28 32" stroke="#f8fafc" strokeOpacity=".5" strokeWidth="1.2"/>
              <path d="M18 80h12M128 80h14M77 12v12M77 135v12" stroke="#67e8f9" strokeOpacity=".5" strokeWidth="1"/>
            </g>
            <g fill="#a5f3fc"><circle cx="18" cy="80" r="2"/><circle cx="142" cy="80" r="2"/><circle cx="77" cy="12" r="2"/><circle cx="77" cy="147" r="2"/></g>
          </svg>
          <div className="dm-core-nucleus"><span/><i/></div>
          <div className="dm-core-circuit" aria-hidden="true"><i/><i/><i/><i/></div>
        </div>
        <div className="dm-core-depth dm-core-depth-front" aria-hidden="true"/>
      </div>
    </div>
    <div className="dm-core-status" aria-hidden="true"><span>DEVMENTOR CORE // ONLINE</span><b>SYS 01</b></div>
  </div>;
};
