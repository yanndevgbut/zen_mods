'use client';

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminDialog } from '@/components/admin/dialog';
import { useAdminActions } from '@/components/admin/shell';
import { mutationFailure } from '@/data/admin';
import { formatIdr } from '@/data/vip';
import { deleteAdminProduct, saveAdminProduct } from './actions';
import type { AdminProduct } from './queries';

type ProductDialog = { mode: 'save'; product: AdminProduct | null } | { mode: 'delete'; product: AdminProduct };

export function ProductsView({ products }: { products: AdminProduct[] }) {
  const { notify } = useAdminActions();
  const [dialog, setDialog] = useState<ProductDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function open(next: ProductDialog | null) {
    setError('');
    setDialog(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = dialog.mode === 'save'
        ? await saveAdminProduct(dialog.product, new FormData(event.currentTarget))
        : await deleteAdminProduct(dialog.product);
      if (!result.ok) { setError(result.error); return; }
      notify(`Produk ${dialog.mode === 'delete' ? 'dihapus' : dialog.product ? 'diperbarui' : 'ditambahkan'}`);
      open(null);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  const removing = dialog?.mode === 'delete';
  const editing = dialog?.mode === 'save' ? dialog.product : null;
  return (
    <section className="za-panel" aria-labelledby="za-products-list">
      <div className="za-panel-head">
        <div><h2 id="za-products-list">Produk Digital</h2><p className="za-sub">Produk yang tampil di halaman /products. Order lewat WhatsApp atau Telegram.</p></div>
        <button className="za-button za-primary" type="button" onClick={() => open({ mode: 'save', product: null })}><Plus size={17} aria-hidden="true" />Tambah Produk</button>
      </div>
      {products.length ? (
        <ul className="list-none" aria-labelledby="za-products-list">
          {products.map((product) => (
            <li className="za-setting" key={product.id}>
              <div className="za-user-identity">
                <h3>{product.name}</h3>
                <p className="za-sub">{product.status === 'active' ? 'Aktif' : 'Nonaktif'} · {formatIdr(product.price)} · /{product.slug}</p>
              </div>
              <div className="za-row-buttons">
                <button className="za-icon-button" type="button" onClick={() => open({ mode: 'save', product })} aria-label={`Edit produk ${product.name}`} title="Edit produk"><Pencil size={15} aria-hidden="true" /></button>
                <button className="za-icon-button za-icon-danger" type="button" onClick={() => open({ mode: 'delete', product })} aria-label={`Hapus produk ${product.name}`} title="Hapus produk"><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="za-sub">Belum ada produk. Tambahkan produk untuk ditampilkan di katalog.</p>}
      {dialog && (
        <AdminDialog title={removing ? 'Hapus Produk' : editing ? 'Edit Produk' : 'Tambah Produk'} compact busy={busy} onClose={() => open(null)}>
          <form className="za-editor" onSubmit={submit} inert={busy}>
            {removing ? (
              <p className="za-delete-copy za-full">Hapus produk <strong>{dialog.product.name}</strong>? Produk langsung hilang dari katalog.</p>
            ) : <>
              <label className="za-field za-full">Nama produk
                <input className="za-input" name="name" required maxLength={120} defaultValue={editing?.name} />
              </label>
              <label className="za-field za-full">Slug (kosongkan untuk otomatis dari nama)
                <input className="za-input" name="slug" maxLength={120} defaultValue={editing?.slug} placeholder="alight-motion-premium" />
              </label>
              <label className="za-field za-full">Deskripsi
                <textarea className="za-input" name="description" rows={3} maxLength={2000} required defaultValue={editing?.description} />
              </label>
              <label className="za-field">Harga (rupiah)
                <input className="za-input" name="price" type="number" min={0} max={100000000} step={1} required defaultValue={editing?.price ?? ''} placeholder="15000" />
              </label>
              <label className="za-field">Status
                <select className="za-input" name="status" defaultValue={editing?.status ?? 'active'}>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </label>
              <label className="za-field za-full">URL icon (opsional)
                <input className="za-input" name="icon_url" type="url" maxLength={2048} defaultValue={editing?.icon_url ?? ''} placeholder="https://..." />
              </label>
            </>}
            {error && <p className="za-form-error za-full" role="alert">{error}</p>}
            <div className="za-dialog-actions za-full">
              <button className="za-button za-secondary" type="button" disabled={busy} onClick={() => open(null)}>Batal</button>
              <button className={`za-button ${removing ? 'za-danger' : 'za-primary'}`} type="submit" disabled={busy}>
                {removing ? busy ? 'Menghapus…' : 'Hapus Produk' : busy ? 'Menyimpan…' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
    </section>
  );
}
