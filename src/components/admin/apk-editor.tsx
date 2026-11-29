'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import { readAdminApkPath, saveAdminApkPath } from '@/app/admin/actions';
import { apkPathMaxLength, mutationFailure, type AdminResult } from '@/data/admin';
import type { AppItem } from '@/types/app';
import { AdminDialog } from './dialog';

export function ApkEditor({ app, onClose, onSave }: { app: AppItem; onClose: () => void; onSave: () => void }) {
  const [loaded, setLoaded] = useState<AdminResult<string | null> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const helpId = useId();

  useEffect(() => {
    let active = true;
    readAdminApkPath(app.id).then(
      (result) => { if (active) setLoaded(result); },
      () => { if (active) setLoaded({ error: 'Gagal memuat path APK. Tutup formulir dan coba lagi.' }); },
    );
    return () => { active = false; };
  }, [app.id]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !loaded || loaded.data === undefined) return;
    const path = String(new FormData(event.currentTarget).get('objectPath') ?? '');
    setSaving(true);
    setError('');
    try {
      const result = await saveAdminApkPath(app.id, path);
      if (!result.ok) { setError(result.error); return; }
      onSave();
    } catch { setError(mutationFailure); }
    finally { setSaving(false); }
  }

  return (
    <AdminDialog title="Atur Path APK" compact busy={saving} onClose={onClose}>
      <p><strong>{app.name}</strong></p>
      <p className="za-sub" id={helpId}>Unggah APK ke bucket privat <code>apks</code> melalui Supabase Dashboard → Storage. Masukkan path relatif di dalam bucket, tanpa nama bucket atau URL.</p>
      {!loaded ? <p className="za-sub" role="status">Memuat path APK…</p> : loaded.data === undefined ? <p className="za-form-error" role="alert">{loaded.error}</p> : (
        <form className="za-editor" onSubmit={save}>
          <label className="za-field za-full">Path APK<input name="objectPath" className="za-input za-mono" required maxLength={apkPathMaxLength} defaultValue={loaded.data ?? ''} placeholder="builds/nama-mod.apk" disabled={saving} aria-describedby={helpId} autoComplete="off" spellCheck={false} /></label>
          {error && <p className="za-form-error za-full" role="alert">{error}</p>}
          <div className="za-dialog-actions za-full">
            <button className="za-button za-secondary" type="button" onClick={onClose} disabled={saving}>Batal</button>
            <button className="za-button za-primary" type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Path APK'}</button>
          </div>
        </form>
      )}
    </AdminDialog>
  );
}
