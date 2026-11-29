'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { readAdminDownloadOptions, saveAdminApp, type AdminDownloadOptions } from '@/app/admin/actions';
import { catalogStatuses, mutationFailure, plans, type AdminResult } from '@/data/admin';
import type { AppItem } from '@/types/app';
import { AdminDialog } from './dialog';

const newDownloadOptions: AdminDownloadOptions = { free_url: null, vip_url: null, use_private_apk: false };

export function CatalogEditor({ app, onClose, onSave }: { app?: AppItem; onClose: () => void; onSave: (message: string) => void }) {
  const appId = app?.id;
  const [loaded, setLoaded] = useState<{ id: string; result: AdminResult<AdminDownloadOptions> }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const downloadResult = loaded && loaded.id === appId ? loaded.result : undefined;
  const downloadOptions = appId ? downloadResult?.data : newDownloadOptions;

  useEffect(() => {
    if (!appId) return;
    let active = true;
    readAdminDownloadOptions(appId).then(
      (result) => { if (active) setLoaded({ id: appId, result }); },
      () => { if (active) setLoaded({ id: appId, result: { error: 'Gagal memuat opsi unduhan. Tutup formulir dan coba lagi.' } }); },
    );
    return () => { active = false; };
  }, [appId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !downloadOptions) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await saveAdminApp(app?.id ?? null, fields);
      if (!result.ok) { setError(result.error); return; }
      onSave(`${String(fields.get('name')).trim()} ${app ? 'diperbarui' : 'ditambahkan ke katalog'}`);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  return (
    <AdminDialog title={app ? 'Edit Mod' : 'Tambah Mod Baru'} onClose={onClose} busy={busy}>
      <form className="za-editor" onSubmit={save} inert={busy}>
        <label className="za-field za-full">Nama Aplikasi / Game<input name="name" className="za-input" required maxLength={120} defaultValue={app?.name} placeholder="Contoh: CapCut Pro Mod" /></label>
        <label className="za-field">Pengembang<input name="developer" className="za-input" required maxLength={120} defaultValue={app?.developer} placeholder="Nama pengembang" /></label>
        <label className="za-field">Jenis<select name="kind" className="za-input" defaultValue={app?.kind ?? 'app'}><option value="app">Aplikasi</option><option value="game">Game</option></select></label>
        <label className="za-field">Kategori<input name="category" className="za-input" required maxLength={80} defaultValue={app?.category} /></label>
        <label className="za-field">Versi Build<input name="version" className="za-input za-mono" required maxLength={64} defaultValue={app?.version} placeholder="v12.4.0-mod" /></label>
        <label className="za-field">Ukuran File (MB)<input name="sizeMb" className="za-input za-mono" type="number" min="0.01" max="99999999.99" step="0.01" required defaultValue={app?.sizeMb} placeholder="85" /></label>
        <label className="za-field">Status Publikasi<select name="status" className="za-input" defaultValue={app?.status ?? 'Draft'}>{catalogStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label className="za-field za-full">Akses Unduhan<select name="accessPlan" className="za-input" required defaultValue={app?.accessPlan ?? 'Free'}>{plans.map((plan) => <option key={plan}>{plan}</option>)}</select><span className="za-sub">Free: semua akun. VIP: hanya akun VIP.</span></label>
        {!downloadOptions ? (
          downloadResult?.error ? <p className="za-form-error za-full" role="alert">{downloadResult.error}</p> : <p className="za-sub za-full" role="status">Memuat opsi unduhan…</p>
        ) : (
          <>
            <label className="za-field">Link Free (SFL)<input name="freeLink" className="za-input" type="url" maxLength={2048} defaultValue={downloadOptions.free_url ?? ''} placeholder="https://" autoComplete="off" spellCheck={false} /><span className="za-sub">Opsional. Gunakan HTTPS dari domain SFL yang diizinkan.</span></label>
            <label className="za-field">Link VIP (MediaFire)<input name="vipLink" className="za-input" type="url" maxLength={2048} defaultValue={downloadOptions.vip_url ?? ''} placeholder="https://www.mediafire.com/…" autoComplete="off" spellCheck={false} /><span className="za-sub">Opsional. Gunakan HTTPS dari MediaFire.</span></label>
            <label className="za-field za-full">
              <span><input type="checkbox" name="usePrivateApk" defaultChecked={downloadOptions.use_private_apk} /> Gunakan APK privat sebagai cadangan</span>
              <span className="za-sub">Dipakai jika link untuk paket akun tidak tersedia. Atur path file lewat menu Atur Path APK.</span>
            </label>
          </>
        )}
        <label className="za-field za-full">Sorotan<input name="highlight" className="za-input" required maxLength={250} defaultValue={app?.highlight} /></label>
        <label className="za-field za-full">Deskripsi<textarea name="description" className="za-input" rows={3} required maxLength={5000} defaultValue={app?.description} /></label>
        <details className="za-extra za-full" open={Boolean(app)}>
          <summary>Fitur, aset, dan promosi</summary>
          <div className="za-editor">
            <label className="za-field za-full">Fitur (satu per baris, maksimal 20)<textarea name="features" className="za-input" rows={3} defaultValue={app?.features.join('\n')} /></label>
            <label className="za-field">URL ikon<input name="icon" className="za-input" maxLength={2048} defaultValue={app?.icon} placeholder="/catalog/..." /></label>
            <label className="za-field">URL banner<input name="banner" className="za-input" maxLength={2048} defaultValue={app?.banner} placeholder="/catalog/..." /></label>
            <label><input type="checkbox" name="featured" defaultChecked={app?.featured} /> Unggulan</label>
            <label><input type="checkbox" name="editor" defaultChecked={app?.editor} /> Pilihan Editor</label>
            <label><input type="checkbox" name="popular" defaultChecked={app?.popular} /> Populer</label>
          </div>
        </details>
        {error && <p className="za-form-error za-full" role="alert">{error}</p>}
        <div className="za-dialog-actions za-full">
          <button className="za-button za-secondary" type="button" onClick={onClose} disabled={busy}>Batal</button>
          <button className="za-button za-primary" type="submit" disabled={busy || !downloadOptions}>{busy ? 'Menyimpan…' : 'Simpan Mod'}</button>
        </div>
      </form>
    </AdminDialog>
  );
}
