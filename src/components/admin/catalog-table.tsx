'use client';

import { useState } from 'react';
import Image from 'next/image';
import { FileDown, Gamepad2, Package, Pencil, RefreshCw, Search, Trash2 } from 'lucide-react';
import { cycleAdminApp, deleteAdminApp } from '@/app/admin/actions';
import { catalogStatuses, mutationFailure } from '@/data/admin';
import type { AppItem } from '@/types/app';
import { ApkEditor } from './apk-editor';
import { AdminDialog } from './dialog';
import { useAdminActions } from './shell';

export function StatusBadge({ label, tone }: { label: string; tone: 'live' | 'review' | 'draft' | 'danger' }) {
  return <span className={`za-status za-status-${tone}`}><span aria-hidden="true" />{label}</span>;
}

function CatalogIcon({ app }: { app: AppItem }) {
  const [failed, setFailed] = useState('');
  const Icon = app.kind === 'game' ? Gamepad2 : Package;
  return (
    <span className="za-app-icon">
      {/^(https?:\/\/|\/(?!\/))/i.test(app.icon) && app.icon !== failed ? (
        <Image src={app.icon} alt="" width={34} height={34} unoptimized onError={() => setFailed(app.icon)} />
      ) : <Icon size={17} aria-hidden="true" />}
    </span>
  );
}

export function CatalogTable({ items, compact = false }: { items: AppItem[]; compact?: boolean }) {
  const { edit, notify } = useAdminActions();
  const [removing, setRemoving] = useState<AppItem | null>(null);
  const [editingApk, setEditingApk] = useState<AppItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function openDelete(app: AppItem | null) {
    setError('');
    setRemoving(app);
  }

  async function deleteMod() {
    if (!removing || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await deleteAdminApp(removing.id);
      if (!result.ok) { setError(result.error); return; }
      notify(`${removing.name} dihapus`);
      openDelete(null);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  async function cycleStatus(app: AppItem) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await cycleAdminApp(app.id, app.status);
      if (!result.ok) { setError(result.error); return; }
      notify(`Status ${app.name} diperbarui`);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  return (
    <>
      {!removing && error && <p className="za-form-error" role="alert">{error}</p>}
      <div className="za-table-scroll" tabIndex={0} role="region" aria-label={compact ? 'Tabel mod terbaru' : 'Tabel katalog mod'}>
        <table className="za-table">
          <thead><tr><th scope="col">Aplikasi</th><th scope="col">Kategori</th><th scope="col">{compact ? 'Versi' : 'Versi & Ukuran'}</th><th scope="col">Status</th><th scope="col">Akses</th><th scope="col">Aksi</th></tr></thead>
          <tbody>
            {items.map((app) => (
              <tr key={app.id}>
                <td><div className="za-app-cell"><CatalogIcon app={app} /><div><strong>{app.name}</strong><div className="za-sub">{app.developer}</div></div></div></td>
                <td>{app.category}</td>
                <td className="za-mono">{app.version}{!compact && <div className="za-sub">{app.sizeMb} MB</div>}</td>
                <td><StatusBadge label={app.status} tone={app.status === 'Live' ? 'live' : app.status === 'Review' ? 'review' : 'draft'} /></td>
                <td><StatusBadge label={app.accessPlan} tone={app.accessPlan === 'VIP' ? 'review' : 'draft'} /></td>
                <td><div className="za-row-buttons">
                  <button className="za-icon-button" type="button" disabled={busy} onClick={() => edit(app)} title="Edit mod" aria-label={`Edit ${app.name}`}><Pencil size={15} /></button>
                  <button className="za-icon-button" type="button" disabled={busy} onClick={() => setEditingApk(app)} title="Atur path APK" aria-label={`Atur path APK ${app.name}`}><FileDown size={15} /></button>
                  <button className="za-icon-button" type="button" disabled={busy} onClick={() => cycleStatus(app)} title="Ubah status" aria-label={`Ubah status ${app.name}`}><RefreshCw size={15} /></button>
                  <button className="za-icon-button za-icon-danger" type="button" disabled={busy} onClick={() => openDelete(app)} title="Hapus mod" aria-label={`Hapus ${app.name}`}><Trash2 size={15} /></button>
                </div></td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={6} className="za-empty">Tidak ada mod yang cocok.</td></tr>}
          </tbody>
        </table>
      </div>
      {editingApk && <ApkEditor key={editingApk.id} app={editingApk} onClose={() => setEditingApk(null)} onSave={() => { setEditingApk(null); notify('Path APK disimpan'); }} />}
      {removing && <AdminDialog title="Hapus Mod" compact busy={busy} onClose={() => openDelete(null)}>
        <p className="za-delete-copy">Hapus <strong>{removing.name}</strong> dari katalog? Tindakan ini tidak dapat dibatalkan.</p>
        {error && <p className="za-form-error" role="alert">{error}</p>}
        <div className="za-dialog-actions"><button className="za-button za-secondary" disabled={busy} onClick={() => openDelete(null)}>Batal</button><button className="za-button za-danger" disabled={busy} onClick={deleteMod}>{busy ? 'Menghapus…' : 'Hapus Mod'}</button></div>
      </AdminDialog>}
    </>
  );
}

export function CatalogView({ apps }: { apps: AppItem[] }) {
  const { search, setSearch } = useAdminActions();
  const [status, setStatus] = useState<AppItem['status'] | 'all'>('all');
  const query = search.trim().toLowerCase();
  const filtered = apps.filter((app) => (status === 'all' || app.status === status) && (!query || [app.name, app.developer, app.version, app.category].some((value) => value.toLowerCase().includes(query))));

  return (
    <section className="za-panel" aria-label="Katalog Mod">
      <div className="za-search za-mobile-search" role="search"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Cari katalog" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari mod atau versi..." /></div>
      <div className="za-panel-head">
        <div className="za-filters" role="group" aria-label="Filter status publikasi">
          {(['all', ...catalogStatuses] as const).map((option) => <button className="za-filter" type="button" aria-pressed={status === option} key={option} onClick={() => setStatus(option)}>{option === 'all' ? 'Semua' : option}</button>)}
        </div>
        <p className="za-sub za-mono" aria-live="polite">Menampilkan {filtered.length} build</p>
      </div>
      <CatalogTable items={filtered} />
    </section>
  );
}
