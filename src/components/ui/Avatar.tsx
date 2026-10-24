import { useState } from 'react';

export function Avatar({ src, label, className = '' }: { src?: string | null; label: string; className?: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const showPhoto = Boolean(src && src !== failedSource && /^https?:\/\//.test(src));
  return showPhoto
    ? <img src={src!} alt={label} className={className} referrerPolicy="no-referrer" onError={() => setFailedSource(src!)} />
    : <span aria-label={label} className={`${className} grid place-items-center bg-violet-600/20 text-violet-200 font-bold`}>{label.trim()[0]?.toUpperCase() || 'U'}</span>;
}
