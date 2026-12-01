'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { AdminDialog } from '@/components/admin/dialog';
import type { MaintenanceSettings } from '@/lib/supabase/database.types';
import { saveMaintenanceSettings } from './actions';

export function MaintenanceSettingsView({ settings }: { settings: MaintenanceSettings }) {
  const [dialog, setDialog] = useState<'toggle' | 'announcement' | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, startTransition] = useTransition();
  const openDialog = (next: typeof dialog) => {
    setError('');
    setFeedback('');
    setDialog(next);
  };
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setError('');
    startTransition(async () => {
      try {
        const result = await saveMaintenanceSettings(fields);
        if (!result.ok) { setError(result.message); return; }
      } catch {
        setError('Pengaturan gagal disimpan. Coba lagi.');
        return;
      }
      setDialog(null);
      setFeedback(dialog === 'announcement' ? 'Pemberitahuan tersimpan.' : 'Mode pemeliharaan diperbarui.');
    });
  }
  return <section className="za-panel za-blank" aria-labelledby="za-settings">
    <h2 id="za-settings">Mode pemeliharaan {settings.enabled ? 'aktif' : 'nonaktif'}</h2>
    <p className="za-sub">Saat aktif, pengunjung tidak dapat membuka katalog, masuk, atau mengunduh. Konsol admin tetap tersedia.</p>
    <div className="za-dialog-actions">
      <button type="button" className="za-button za-secondary" aria-haspopup="dialog" onClick={() => openDialog('announcement')}>Edit pemberitahuan</button>
      <button type="button" className="za-button za-primary" aria-haspopup="dialog" onClick={() => openDialog('toggle')}>{settings.enabled ? 'Matikan' : 'Aktifkan'} mode pemeliharaan</button>
    </div>
    {feedback && <p className="za-sub" role="status">{feedback}</p>}
    {dialog && <AdminDialog title={dialog === 'announcement' ? 'Pemberitahuan pemeliharaan' : `${settings.enabled ? 'Matikan' : 'Aktifkan'} mode pemeliharaan?`} compact busy={busy} onClose={() => openDialog(null)}>
      <form className="za-editor" onSubmit={save}>
        {dialog === 'announcement' ? <>
          <label className="za-field za-full">Judul<input name="title" className="za-input" required maxLength={100} defaultValue={settings.title} disabled={busy} /></label>
          <label className="za-field za-full">Pesan<textarea name="message" className="za-input" rows={5} required maxLength={1000} defaultValue={settings.message} disabled={busy} /></label>
          <label className="za-field za-full">Perkiraan selesai (opsional)<input name="eta" className="za-input" maxLength={120} defaultValue={settings.eta ?? ''} disabled={busy} /></label>
        </> : <>
          <input type="hidden" name="enabled" value={settings.enabled ? 'off' : 'on'} />
          <p className="za-sub za-full">{settings.enabled ? 'Katalog dan unduhan akan dibuka kembali.' : 'Katalog, login publik, dan unduhan akan ditutup sementara.'}</p>
        </>}
        {error && <p className="za-form-error za-full" role="alert">{error}</p>}
        <div className="za-dialog-actions za-full"><button type="button" className="za-button za-secondary" disabled={busy} onClick={() => openDialog(null)}>Batal</button><button type="submit" className="za-button za-primary" disabled={busy}>{busy ? 'Menyimpan…' : dialog === 'announcement' ? 'Simpan pemberitahuan' : settings.enabled ? 'Matikan mode' : 'Aktifkan mode'}</button></div>
      </form>
    </AdminDialog>}
  </section>;
}
