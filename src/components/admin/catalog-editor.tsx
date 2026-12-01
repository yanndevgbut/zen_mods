'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createAdminApp, readAdminCatalogFactors, readAdminDownloadOptions, saveAdminApp, type AdminCatalogFactor, type AdminDownloadOptions } from '@/app/admin/actions';
import { readAdminCategories } from '@/app/admin/categories/actions';
import type { Category } from '@/app/admin/categories/queries';
import { catalogStatuses, mutationFailure, plans, type AdminResult } from '@/data/admin';
import type { AppItem } from '@/types/app';
import { AdminDialog } from './dialog';

const newDownloadOptions: Pick<AdminDownloadOptions, 'free_url' | 'vip_url'> = { free_url: null, vip_url: null };

export function CatalogEditor({ app, onClose, onSave }: { app?: AppItem; onClose: () => void; onSave: (message: string) => void }) {
  const appId = app?.id;
  const [loaded, setLoaded] = useState<{ id: string; result: AdminResult<AdminDownloadOptions> }>();
  const [categoryResult, setCategoryResult] = useState<AdminResult<Category[]>>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [draft, setDraft] = useState<FormData>();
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
    if (!appId) { setDraft(fields); return; }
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
          <button className="za-button za-primary" type="submit" disabled={busy || !canSave}>{busy ? 'Menyimpan…' : 'Simpan Mod'}</button>
        </div>
      </form>
    </AdminDialog>
  );

  return (
    <>
      {editor}
      {draft && <CatalogVerification draft={draft} onBack={() => setDraft(undefined)} onSave={onSave} />}
    </>
  );
}

function CatalogVerification({ draft, onBack, onSave }: { draft: FormData; onBack: () => void; onSave: (message: string) => void }) {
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
      const result = await createAdminApp(draft, verification);
      if (!result.ok) { setError(result.error); return; }
      onSave(`${String(draft.get('name')).trim()} ditambahkan ke katalog`);
    } catch { setError(mutationFailure); }
    finally { submitting.current = false; setBusy(false); }
  }

  return (
    <AdminDialog title="Verifikasi Tambah Mod" onClose={onBack} busy={busy} compact>
      <form className="za-editor" onSubmit={verifyAndSave}>
        <p className="za-sub za-full">Masukkan kode terbaru dari authenticator untuk menyimpan mod ini. Setiap penambahan mod memerlukan kode baru.</p>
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
          <button className="za-button za-primary" type="submit" disabled={busy || !hasFactors}>{busy ? 'Memverifikasi…' : 'Verifikasi dan Simpan'}</button>
        </div>
      </form>
    </AdminDialog>
  );
}
