import React, { useRef } from 'react';

interface AICoreProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const AICore: React.FC<AICoreProps> = ({ size = 'lg', label = 'DevMentor AI Core' }) => {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty('--core-rx', `${-y * 8}deg`);
    node.style.setProperty('--core-ry', `${x * 10}deg`);
    node.style.setProperty('--core-light-x', `${50 + x * 34}%`);
    node.style.setProperty('--core-light-y', `${50 + y * 34}%`);
  };

  const reset = () => {
    const node = ref.current;
    if (!node) return;
    node.style.setProperty('--core-rx', '0deg');
    node.style.setProperty('--core-ry', '0deg');
    node.style.setProperty('--core-light-x', '50%');
    node.style.setProperty('--core-light-y', '50%');
  };

  return (
    <div
      ref={ref}
      className={`ai-core ai-core-${size}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
      role="img"
      aria-label={label}
    >
      <div className="ai-core-glow" />
      <div className="ai-core-ring ring-one" />
      <div className="ai-core-ring ring-two" />
      <div className="ai-core-ring ring-three" />
      <div className="ai-core-sphere">
        <div className="ai-core-grid" />
        <div className="ai-core-nucleus" />
        <span className="core-node node-a" />
        <span className="core-node node-b" />
        <span className="core-node node-c" />
        <span className="core-node node-d" />
      </div>
      <span className="orbit-symbol orbit-symbol-a">{'</>'}</span>
      <span className="orbit-symbol orbit-symbol-b">AI</span>
      <span className="orbit-symbol orbit-symbol-c">JS</span>
      <span className="orbit-symbol orbit-symbol-d">{'>_'}</span>
    </div>
  );
};
