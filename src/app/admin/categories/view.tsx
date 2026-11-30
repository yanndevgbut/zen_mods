'use client';

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminDialog } from '@/components/admin/dialog';
import { useAdminActions } from '@/components/admin/shell';
import { mutationFailure } from '@/data/admin';
import { deleteAdminCategory, saveAdminCategory } from './actions';
import type { Category } from './queries';

type CategoryDialog = { mode: 'save'; category: Category | null } | { mode: 'delete'; category: Category };

export function CategoriesView({ categories }: { categories: Category[] }) {
  const { notify } = useAdminActions();
  const [dialog, setDialog] = useState<CategoryDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function open(next: CategoryDialog | null) {
    setError('');
    setDialog(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || busy) return;
    const { mode, category } = dialog;
    const name = mode === 'save' ? String(new FormData(event.currentTarget).get('name') ?? '').trim() : category.name;
    setBusy(true);
    setError('');
    try {
      const result = mode === 'save' ? await saveAdminCategory(category, name) : await deleteAdminCategory(category);
      if (!result.ok) { setError(result.error); return; }
      notify(`Kategori ${name} ${mode === 'delete' ? 'dihapus' : category ? 'diperbarui' : 'ditambahkan'}`);
      open(null);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  const removing = dialog?.mode === 'delete';
  return (
    <section className="za-panel" aria-labelledby="za-categories-list">
      <div className="za-panel-head">
        <div><h2 id="za-categories-list">Daftar Kategori</h2><p className="za-sub">Kategori yang dapat dipilih saat menambah atau mengedit mod.</p></div>
        <button className="za-button za-primary" type="button" onClick={() => open({ mode: 'save', category: null })}><Plus size={17} aria-hidden="true" />Tambah Kategori</button>
      </div>
      {categories.length ? (
        <ul className="list-none" aria-labelledby="za-categories-list">
          {categories.map((category) => (
            <li className="za-setting" key={category.id}>
              <h3 className="za-user-identity">{category.name}</h3>
              <div className="za-row-buttons">
                <button className="za-icon-button" type="button" onClick={() => open({ mode: 'save', category })} aria-label={`Edit kategori ${category.name}`} title="Edit kategori"><Pencil size={15} aria-hidden="true" /></button>
                <button className="za-icon-button za-icon-danger" type="button" onClick={() => open({ mode: 'delete', category })} aria-label={`Hapus kategori ${category.name}`} title="Hapus kategori"><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="za-sub">Belum ada kategori. Tambahkan kategori untuk mulai mengelompokkan mod.</p>}
      {dialog && (
        <AdminDialog title={removing ? 'Hapus Kategori' : dialog.category ? 'Edit Kategori' : 'Tambah Kategori'} compact busy={busy} onClose={() => open(null)}>
          <form className="za-editor" onSubmit={submit} inert={busy}>
            {removing ? (
              <p className="za-delete-copy za-full">Hapus kategori <strong>{dialog.category?.name}</strong>? Kategori hanya dapat dihapus jika tidak digunakan oleh mod.</p>
            ) : (
              <label className="za-field za-full">Nama Kategori
                <input className="za-input" name="name" required maxLength={80} defaultValue={dialog.category?.name} />
                {dialog.category && <span className="za-sub">Nama kategori ikut berubah pada semua mod yang menggunakannya.</span>}
              </label>
            )}
            {error && <p className="za-form-error za-full" role="alert">{error}</p>}
            <div className="za-dialog-actions za-full">
              <button className="za-button za-secondary" type="button" disabled={busy} onClick={() => open(null)}>Batal</button>
              <button className={`za-button ${removing ? 'za-danger' : 'za-primary'}`} type="submit" disabled={busy}>
                {removing ? busy ? 'Menghapus…' : 'Hapus Kategori' : busy ? 'Menyimpan…' : 'Simpan Kategori'}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
    </section>
  );
}
