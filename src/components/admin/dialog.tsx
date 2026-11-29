'use client';

import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function AdminDialog({ title, children, onClose, compact = false, busy = false }: { title: string; children: ReactNode; onClose: () => void; compact?: boolean; busy?: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog className={`za-dialog${compact ? ' za-dialog-compact' : ''}`} ref={dialogRef} aria-labelledby={titleId} aria-busy={busy} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }} onClick={(event) => { if (!busy && event.target === event.currentTarget) onClose(); }}>
      <div className="za-dialog-inner">
        <div className="za-panel-head">
          <h2 id={titleId}>{title}</h2>
          <button className="za-icon-button" type="button" onClick={onClose} disabled={busy} aria-label="Tutup dialog"><X size={18} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
