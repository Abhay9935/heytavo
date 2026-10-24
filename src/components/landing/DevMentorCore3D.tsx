import React, { useEffect, useRef } from 'react';
import { DevMentorLogo } from '../brand/DevMentorLogo';

const nodes = [
  ['Architecture','architecture'],
  ['Code','code'],
  ['Deploy','deploy'],
  ['Security','security'],
  ['Learn','learn'],
  ['AI','ai'],
] as const;

export const DevMentorCore3D:React.FC = () => {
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
    targetRef.current={x:px*8,y:py*-7};
    if(frameRef.current===undefined)frameRef.current=requestAnimationFrame(apply);
  };
  const reset=()=>{targetRef.current={x:0,y:0};if(frameRef.current===undefined)frameRef.current=requestAnimationFrame(apply);};
  useEffect(()=>()=>{if(frameRef.current!==undefined)cancelAnimationFrame(frameRef.current);},[]);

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
          <DevMentorLogo variant="icon" size="xl" decorative className="dm-core-brandmark" />
          <div className="dm-core-nucleus"><span/><i/></div>
          <div className="dm-core-circuit" aria-hidden="true"><i/><i/><i/><i/></div>
        </div>
        <div className="dm-core-depth dm-core-depth-front" aria-hidden="true"/>
      </div>
    </div>
    <div className="dm-core-status" aria-hidden="true"><span>DEVMENTOR CORE // ONLINE</span><b>SYS 01</b></div>
  </div>;
};
