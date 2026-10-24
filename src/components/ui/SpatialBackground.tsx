import React from 'react';

export const SpatialBackground: React.FC = () => {
  return (
    <div className="spatial-background" aria-hidden="true">
      <div className="spatial-grid" />
      <div className="ambient-orb ambient-orb-a" />
      <div className="ambient-orb ambient-orb-b" />
      <div className="ambient-orb ambient-orb-c" />
      <div className="neural-lines" />
      <div className="code-dust code-dust-a">{'</>'}</div>
      <div className="code-dust code-dust-b">{'{}'}</div>
      <div className="code-dust code-dust-c">{'01'}</div>
    </div>
  );
};
