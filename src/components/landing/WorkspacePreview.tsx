import type { CSSProperties } from 'react';
import { workspaceLayout } from './previewLayout';
import { portfolio } from './tourContent';

export function WorkspacePreview({ aspect, className }: { aspect: number; className: string }) {
  const { width, height, elements } = workspaceLayout(aspect);
  return (
    <div
      role="img"
      aria-label={`DevMentor preview for ${portfolio.name}. Selected blueprint step: ${portfolio.step}. ${portfolio.summary}`}
      className={`engineer-workspace ${className}`}
      style={{ aspectRatio: aspect }}
    >
      {elements.map((item, i) => {
        const position: CSSProperties = { left: `${100 * item.x / width}%`, top: `${100 * item.y / height}%` };
        return item.kind === 'box' ? <div key={i} aria-hidden="true" style={{
          ...position,
          width: `${100 * item.width / width}%`,
          height: `${100 * item.height / height}%`,
          background: item.fill,
          borderRadius: `${(item.radius ?? 0) / 10}cqw`,
          border: item.stroke ? `max(1px, .1cqw) solid ${item.stroke}` : undefined,
        }} /> : <span key={i} aria-hidden="true" style={{
          ...position, color: item.color, fontWeight: item.weight, fontSize: `${item.size / 10}cqw`,
          fontFamily: item.mono ? 'var(--font-mono)' : 'var(--font-sans)',
        }}>{item.value}</span>;
      })}
    </div>
  );
}
