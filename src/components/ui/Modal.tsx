import React, { useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../hooks/useModalFocus';

export function Modal({ label, busy = false, onClose, children }: { label: string; busy?: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const close = useCallback(() => { if (!busy) closeRef.current(); }, [busy]);
  useModalFocus(ref, true, close);
  return createPortal(<div className="fixed inset-0 z-[100] bg-black/75 grid place-items-center p-4" onPointerDown={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div ref={ref} role="dialog" data-ui-dialog aria-modal="true" aria-label={label} aria-busy={busy} tabIndex={-1} className="w-full max-w-xl max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-ui-line bg-ui-panel p-6 shadow-2xl">{children}</div>
  </div>, document.body);
}
