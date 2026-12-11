'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createAdminApp, readAdminDownloadOptions, saveAdminApp, saveAdminAppLinks, type AdminDownloadOptions } from '@/app/admin/actions';
import { catalogLinksChanged } from '@/lib/catalog-link-input';
import { readAdminCategories } from '@/app/admin/categories/actions';
import type { Category } from '@/app/admin/categories/queries';
import { catalogStatuses, mutationFailure, plans, type AdminResult } from '@/data/admin';
import type { AppItem } from '@/types/app';
import { CatalogVerification } from './catalog-verification';
import { AdminDialog } from './dialog';

const newDownloadOptions: AdminDownloadOptions = { releaseManaged: false, free_url: null, vip_url: null, uploader: null };

export function CatalogEditor({ app, onClose, onSave }: { app?: AppItem; onClose: () => void; onSave: (message: string) => void }) {
  const appId = app?.id;
  const [loaded, setLoaded] = useState<{ id: string; result: AdminResult<AdminDownloadOptions> }>();
  const [categoryResult, setCategoryResult] = useState<AdminResult<Category[]>>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [draft, setDraft] = useState<{ fields: FormData; links?: { appId: string; free: string | null; vip: string | null } }>();
  const downloadResult = loaded && loaded.id === appId ? loaded.result : undefined;
  const downloadOptions = appId ? downloadResult?.data : newDownloadOptions;
  const categories = categoryResult?.data;
  const canSave = Boolean(downloadOptions && categories?.length);

  useEffect(() => {
    let active = true;
    readAdminCategories().then(
      (result) => { if (active) setCategoryResult(result); },
      () => { if (active) setCategoryResult({ error: 'Gagal memuat kategori. Tutup formulir dan coba lagi.' }); },
    );
    return () => { active = false; };
  }, []);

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
    if (submitting.current || draft || !canSave) return;
    const fields = new FormData(event.currentTarget);
    setError('');
    if (!appId) { setDraft({ fields }); return; }
    if (fields.has('showUploader') === downloadOptions?.uploader?.visible) fields.delete('uploaderReleaseId');
    if (downloadOptions?.releaseManaged === false && catalogLinksChanged(fields, downloadOptions)) {
      setDraft({ fields, links: { appId, free: downloadOptions.free_url, vip: downloadOptions.vip_url } });
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const result = await saveAdminApp(appId, fields);
      if (!result.ok) { setError(result.error); return; }
      onSave(`${String(fields.get('name')).trim()} diperbarui`);
    } catch { setError(mutationFailure); }
    finally { submitting.current = false; setBusy(false); }
  }

  const editor = (
    <AdminDialog title={app ? 'Edit Mod' : 'Tambah Mod Baru'} onClose={onClose} busy={busy}>
      <form className="za-editor" onSubmit={save} inert={busy}>
        <label className="za-field za-full">Nama Aplikasi / Game<input name="name" className="za-input" required maxLength={120} defaultValue={app?.name} placeholder="Contoh: CapCut Pro Mod" /></label>
        <label className="za-field">Pengembang<input name="developer" className="za-input" required maxLength={120} defaultValue={app?.developer} placeholder="Nama pengembang" /></label>
        <label className="za-field">Jenis<select name="kind" className="za-input" defaultValue={app?.kind ?? 'app'}><option value="app">Aplikasi</option><option value="game">Game</option></select></label>
        <label className="za-field">Kategori
          {categories?.length ? (
            <select key="ready" name="category" className="za-input" required defaultValue={categories.some(({ name }) => name === app?.category) ? app?.category : ''}>
              <option value="" disabled>Pilih kategori</option>
              {categories.map(({ id, name }) => <option key={id} value={name}>{name}</option>)}
            </select>
          ) : (
            <select name="category" className="za-input" disabled>
              <option>{categoryResult ? 'Kategori tidak tersedia' : 'Memuat kategori…'}</option>
            </select>
          )}
          {categoryResult?.error ? (
            <span className="za-form-error" role="alert">{categoryResult.error}</span>
          ) : categories && !categories.length ? (
            <span className="za-sub">Tambahkan kategori lewat menu Kategori terlebih dahulu.</span>
          ) : !categories ? <span className="za-sr" role="status">Memuat kategori…</span> : null}
        </label>
        <label className="za-field">Versi Build<input name="version" className="za-input za-mono" required maxLength={64} defaultValue={app?.version} placeholder="v12.4.0-mod" readOnly={Boolean(app && downloadOptions?.releaseManaged !== false)} /></label>
        <label className="za-field">Ukuran File (MB)<input name="sizeMb" className="za-input za-mono" type="number" min="0.01" max="99999999.99" step="0.01" required defaultValue={app?.sizeMb} placeholder="85" /></label>
        <label className="za-field">Status Publikasi<select name="status" className="za-input" defaultValue={app?.status ?? 'Draft'}>{catalogStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label className="za-field za-full">Akses Unduhan<select name="accessPlan" className="za-input" required defaultValue={app?.accessPlan ?? 'Free'}>{plans.map((plan) => <option key={plan}>{plan}</option>)}</select><span className="za-sub">Free: semua akun. VIP: hanya akun VIP.</span></label>
        {!downloadOptions ? (
          downloadResult?.error ? <p className="za-form-error za-full" role="alert">{downloadResult.error}</p> : <p className="za-sub za-full" role="status">Memuat opsi unduhan…</p>
        ) : downloadOptions.releaseManaged ? (
          <p className="za-sub za-full">Versi dan link unduhan dikelola lewat Update Apps. Link versi awal disimpan sebagai bagian dari riwayat rilis.</p>
        ) : (
          <>
            <label className="za-field">Link Free<input name="freeLink" className="za-input" type="url" maxLength={2048} defaultValue={downloadOptions.free_url ?? ''} placeholder="https://" autoComplete="off" spellCheck={false} /><span className="za-sub">Opsional. Gunakan HTTPS dari domain publik.</span></label>
            <label className="za-field">Link VIP<input name="vipLink" className="za-input" type="url" maxLength={2048} defaultValue={downloadOptions.vip_url ?? ''} placeholder="https://" autoComplete="off" spellCheck={false} /><span className="za-sub">Opsional. Gunakan HTTPS dari domain publik.</span></label>
          </>
        )}
        <label className="za-field za-full">Sorotan<input name="highlight" className="za-input" required maxLength={250} defaultValue={app?.highlight} /></label>
        <label className="za-field za-full">Deskripsi<textarea name="description" className="za-input" rows={3} required maxLength={5000} defaultValue={app?.description} /></label>
        <details className="za-extra za-full" open={Boolean(app)}>
          <summary>Fitur, aset, dan promosi</summary>
          <div className="za-editor">
            <label className="za-field za-full">Fitur (satu per baris, maksimal 20)<textarea name="features" className="za-input" rows={3} defaultValue={app?.features.join('\n')} /></label>
            <label className="za-field">URL ikon<input name="icon" className="za-input" maxLength={2048} defaultValue={app?.icon} placeholder="/catalog/..." /></label>
            <label className="za-field">URL banner (opsional)<input name="banner" className="za-input" maxLength={2048} defaultValue={app?.banner} placeholder="/catalog/..." /><span className="za-sub">Kosongkan jika mod tidak punya banner.</span></label>
            <label><input type="checkbox" name="featured" defaultChecked={app?.featured} /> Unggulan</label>
            <label><input type="checkbox" name="editor" defaultChecked={app?.editor} /> Pilihan Editor</label>
            <label><input type="checkbox" name="popular" defaultChecked={app?.popular} /> Populer</label>
          </div>
        </details>
        {!app ? <label className="za-full"><input type="checkbox" name="showUploader" /> Tampilkan username saya di detail mod</label> : downloadOptions && (
          <div className="za-full">
            {downloadOptions.uploader?.can_show && <input type="hidden" name="uploaderReleaseId" value={downloadOptions.uploader.release_id} />}
            <label><input type="checkbox" name="showUploader" defaultChecked={downloadOptions.uploader?.visible} disabled={!downloadOptions.uploader?.can_show} aria-describedby="za-uploader-help" /> Tampilkan username pengunggah asli</label>
            <p id="za-uploader-help" className="za-sub">{downloadOptions.uploader?.can_show ? 'Hanya untuk rilis terbaru di halaman detail mod.' : 'Username pengunggah asli tidak tercatat.'}</p>
          </div>
        )}
        {error && <p className="za-form-error za-full" role="alert">{error}</p>}
        <div className="za-dialog-actions za-full">
          <button className="za-button za-secondary" type="button" onClick={onClose} disabled={busy}>Batal</button>
          <button className="za-button za-primary" type="submit" disabled={busy || !canSave}>{busy ? 'Menyimpan…' : 'Simpan Mod'}</button>
        </div>
      </form>
    </AdminDialog>
  );

  return (
    <>
      {editor}
      {draft && <CatalogVerification
        title={draft.links ? 'Verifikasi Perubahan Link' : 'Verifikasi Tambah Mod'}
        description={draft.links ? 'Masukkan kode terbaru dari authenticator untuk mengubah link unduhan versi awal.' : 'Masukkan kode terbaru dari authenticator untuk menyimpan mod ini. Setiap penambahan mod memerlukan kode baru.'}
        submitLabel="Verifikasi dan Simpan"
        onBack={() => setDraft(undefined)}
        onVerify={(verification) => draft.links ? saveAdminAppLinks(draft.links.appId, draft.fields, verification, draft.links) : createAdminApp(draft.fields, verification)}
        onSuccess={() => onSave(`${String(draft.fields.get('name')).trim()} ${draft.links ? 'diperbarui' : 'ditambahkan ke katalog'}`)}
      />}
    </>
  );
}
