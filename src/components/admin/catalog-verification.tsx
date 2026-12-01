'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { readAdminCatalogFactors, type AdminCatalogFactor } from '@/app/admin/actions';
import { mutationFailure, type AdminMutation, type AdminResult } from '@/data/admin';
import { AdminDialog } from './dialog';

export function CatalogVerification({ title, description, submitLabel, onBack, onVerify, onSuccess }: {
  title: string;
  description: string;
  submitLabel: string;
  onBack: () => void;
  onVerify: (verification: FormData) => Promise<AdminMutation>;
  onSuccess: () => void;
}) {
  const [factors, setFactors] = useState<AdminResult<AdminCatalogFactor[]>>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    readAdminCatalogFactors().then(
      (result) => { if (active) setFactors(result); },
      () => { if (active) setFactors({ error: 'Authenticator belum dapat diperiksa. Kembali lalu coba lagi.' }); },
    );
    return () => { active = false; };
  }, []);

  const hasFactors = Boolean(factors?.data?.length);
  useEffect(() => { if (hasFactors && !busy) codeRef.current?.focus(); }, [hasFactors, busy]);

  async function verifyAndSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !hasFactors) return;
    const verification = new FormData(event.currentTarget);
    if (codeRef.current) codeRef.current.value = '';
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await onVerify(verification);
      if (!result.ok) { setError(result.error); return; }
      onSuccess();
    } catch { setError(mutationFailure); }
    finally { submitting.current = false; setBusy(false); }
  }

  return (
    <AdminDialog title={title} onClose={onBack} busy={busy} compact>
      <form className="za-editor" onSubmit={verifyAndSave}>
        <p className="za-sub za-full">{description}</p>
        {!factors ? <p className="za-sub za-full" role="status">Memuat authenticator…</p> :
          factors.error ? <p className="za-form-error za-full" role="alert">{factors.error}</p> :
          !hasFactors ? <p className="za-form-error za-full" role="alert">Tidak ada authenticator TOTP terverifikasi untuk akun ini.</p> : (
            <>
              {factors.data?.length === 1 ? <input type="hidden" name="factorId" value={factors.data[0].id} /> : (
                <label className="za-field za-full">Authenticator
                  <select className="za-input" name="factorId" required disabled={busy}>
                    {factors.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
              )}
              <label className="za-field za-full">Kode authenticator
                <input className="za-input za-mono" ref={codeRef} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={busy} />
              </label>
            </>
          )}
        {error && <p className="za-form-error za-full" role="alert">{error}</p>}
        <div className="za-dialog-actions za-full">
          <button className="za-button za-secondary" type="button" onClick={onBack} disabled={busy}>Kembali ke draf</button>
          <button className="za-button za-primary" type="submit" disabled={busy || !hasFactors}>{busy ? 'Memverifikasi…' : submitLabel}</button>
        </div>
      </form>
    </AdminDialog>
  );
}
