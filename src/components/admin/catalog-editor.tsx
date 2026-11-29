'use client';

import { useState, type FormEvent } from 'react';
import { useCatalog } from '@/lib/repositories/catalog';
import type { AppItem } from '@/types/app';
import { AdminDialog } from './dialog';

export const catalogStatuses: AppItem['status'][] = ['Live', 'Review', 'Draft'];

function makeSlug(name: string) {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mod';
}

export function CatalogEditor({ app, onClose, onSave }: { app?: AppItem; onClose: () => void; onSave: (message: string) => void }) {
  const { apps, setApps } = useCatalog();
  const [error, setError] = useState('');
  const categories = [...new Set(['Editing', 'Game', 'Tools', 'Streaming', ...apps.map((entry) => entry.category)])];

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (key: string) => String(fields.get(key) ?? '').trim();
    const name = text('name');
    const developer = text('developer');
    const version = text('version');
    const category = text('category');
    if (!name || !developer || !version || !category) {
      setError('Nama, pengembang, kategori, dan versi tidak boleh kosong.');
      return;
    }
    const validAsset = (value: string) => {
      if (!value) return true;
      if (/[\\\s]/.test(value)) return false;
      if (/^\/(?!\/)/.test(value)) return true;
      try {
        const url = new URL(value);
        return /^https?:\/\//i.test(value) && !url.username && !url.password;
      } catch { return false; }
    };
    if (!validAsset(text('icon')) || !validAsset(text('banner'))) {
      setError('Aset harus berupa path lokal atau URL HTTP(S).');
      return;
    }
    const id = app?.id ?? `mod-${Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, '0')).join('')}`;
    const details = {
      id, name, developer, category, version,
      kind: text('kind') === 'game' ? 'game' as const : 'app' as const,
      sizeMb: Number(text('sizeMb')),
      status: text('status') as AppItem['status'],
      highlight: text('highlight'),
      description: text('description'),
      features: text('features').split('\n').map((feature) => feature.trim()).filter(Boolean),
      icon: text('icon') || '/admin/mod-placeholder.svg',
      banner: text('banner') || '/admin/mod-placeholder.svg',
      rating: app?.rating ?? 0,
      createdAt: app?.createdAt ?? new Date().toISOString(),
    };
    setApps((items) => {
      if (app) return items.map((entry) => entry.id === app.id ? { ...entry, ...details, slug: entry.slug } : entry);
      const base = makeSlug(name);
      let slug = base;
      for (let suffix = 2; items.some((entry) => entry.slug === slug); suffix++) slug = `${base}-${suffix}`;
      return [{ ...details, slug }, ...items];
    });
    onSave(app ? `${name} diperbarui` : `${name} ditambahkan ke katalog`);
  }

  return (
    <AdminDialog title={app ? 'Edit Mod' : 'Tambah Mod Baru'} onClose={onClose}>
      <form className="za-editor" onSubmit={save}>
        <label className="za-field za-full">Nama Aplikasi / Game<input name="name" className="za-input" required defaultValue={app?.name} placeholder="Contoh: CapCut Pro Mod" /></label>
        <label className="za-field">Pengembang<input name="developer" className="za-input" required defaultValue={app?.developer} placeholder="Nama pengembang" /></label>
        <label className="za-field">Jenis<select name="kind" className="za-input" defaultValue={app?.kind ?? 'app'}><option value="app">Aplikasi</option><option value="game">Game</option></select></label>
        <label className="za-field">Kategori<input name="category" className="za-input" list="za-categories" required defaultValue={app?.category ?? 'Editing'} /><datalist id="za-categories">{categories.map((category) => <option value={category} key={category} />)}</datalist></label>
        <label className="za-field">Versi Build<input name="version" className="za-input za-mono" required defaultValue={app?.version} placeholder="v12.4.0-mod" /></label>
        <label className="za-field">Ukuran File (MB)<input name="sizeMb" className="za-input za-mono" type="number" min="0.01" step="0.01" required defaultValue={app?.sizeMb} placeholder="85" /></label>
        <label className="za-field">Status Publikasi<select name="status" className="za-input" defaultValue={app?.status ?? 'Draft'}>{catalogStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        <details className="za-extra za-full" open={Boolean(app)}>
          <summary>Detail katalog dan aset</summary>
          <div className="za-editor">
            <label className="za-field za-full">Sorotan<input name="highlight" className="za-input" defaultValue={app?.highlight} /></label>
            <label className="za-field za-full">Deskripsi<textarea name="description" className="za-input" rows={3} defaultValue={app?.description} /></label>
            <label className="za-field za-full">Fitur (satu per baris)<textarea name="features" className="za-input" rows={3} defaultValue={app?.features.join('\n')} /></label>
            <label className="za-field">URL ikon<input name="icon" className="za-input" defaultValue={app?.icon} placeholder="/catalog/..." /></label>
            <label className="za-field">URL banner<input name="banner" className="za-input" defaultValue={app?.banner} placeholder="/catalog/..." /></label>
          </div>
        </details>
        {error && <p className="za-form-error za-full" role="alert">{error}</p>}
        <div className="za-dialog-actions za-full">
          <button className="za-button za-secondary" type="button" onClick={onClose}>Batal</button>
          <button className="za-button za-primary" type="submit">Simpan Mod</button>
        </div>
      </form>
    </AdminDialog>
  );
}
