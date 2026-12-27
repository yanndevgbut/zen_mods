'use client';

import { useState, type FormEvent } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminDialog } from '@/components/admin/dialog';
import { useAdminActions } from '@/components/admin/shell';
import { mutationFailure } from '@/data/admin';
import { deleteAdminTutorial, saveAdminTutorial } from './actions';
import type { AdminTutorial } from './queries';

type TutorialDialog = { mode: 'save'; tutorial: AdminTutorial | null } | { mode: 'delete'; tutorial: AdminTutorial };

export function TutorialsView({ tutorials }: { tutorials: AdminTutorial[] }) {
  const { notify } = useAdminActions();
  const [dialog, setDialog] = useState<TutorialDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function open(next: TutorialDialog | null) {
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
        ? await saveAdminTutorial(dialog.tutorial, new FormData(event.currentTarget))
        : await deleteAdminTutorial(dialog.tutorial);
      if (!result.ok) { setError(result.error); return; }
      notify(`Tutorial ${dialog.mode === 'delete' ? 'dihapus' : dialog.tutorial ? 'diperbarui' : 'ditambahkan'}`);
      open(null);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  const removing = dialog?.mode === 'delete';
  const editing = dialog?.mode === 'save' ? dialog.tutorial : null;
  return (
    <section className="za-panel" aria-labelledby="za-tutorials-list">
      <div className="za-panel-head">
        <div><h2 id="za-tutorials-list">Tutorial VIP</h2><p className="za-sub">Tutorial yang tampil di Dashboard VIP. Tonton membuka link video di tab baru.</p></div>
        <button className="za-button za-primary" type="button" onClick={() => open({ mode: 'save', tutorial: null })}><Plus size={17} aria-hidden="true" />Tambah Tutorial</button>
      </div>
      {tutorials.length ? (
        <ul className="list-none" aria-labelledby="za-tutorials-list">
          {tutorials.map((tutorial) => (
            <li className="za-setting" key={tutorial.id}>
              <div className="za-user-identity">
                <h3>{tutorial.title}</h3>
                <p className="za-sub">{tutorial.is_published ? 'Tayang' : 'Draft'} · Urutan {tutorial.sort_order} · <a href={tutorial.video_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">Buka video <ExternalLink size={12} aria-hidden="true" /></a></p>
              </div>
              <div className="za-row-buttons">
                <button className="za-icon-button" type="button" onClick={() => open({ mode: 'save', tutorial })} aria-label={`Edit tutorial ${tutorial.title}`} title="Edit tutorial"><Pencil size={15} aria-hidden="true" /></button>
                <button className="za-icon-button za-icon-danger" type="button" onClick={() => open({ mode: 'delete', tutorial })} aria-label={`Hapus tutorial ${tutorial.title}`} title="Hapus tutorial"><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="za-sub">Belum ada tutorial. Tambahkan tutorial untuk memandu pengguna VIP.</p>}
      {dialog && (
        <AdminDialog title={removing ? 'Hapus Tutorial' : editing ? 'Edit Tutorial' : 'Tambah Tutorial'} compact busy={busy} onClose={() => open(null)}>
          <form className="za-editor" onSubmit={submit} inert={busy}>
            {removing ? (
              <p className="za-delete-copy za-full">Hapus tutorial <strong>{dialog.tutorial.title}</strong>? Tutorial langsung hilang dari Dashboard VIP.</p>
            ) : <>
              <label className="za-field za-full">Judul
                <input className="za-input" name="title" required maxLength={120} defaultValue={editing?.title} />
              </label>
              <label className="za-field za-full">Deskripsi
                <textarea className="za-input" name="description" rows={3} maxLength={1000} defaultValue={editing?.description} />
              </label>
              <label className="za-field za-full">Link video (https)
                <input className="za-input" name="video_url" type="url" required maxLength={2048} defaultValue={editing?.video_url} placeholder="https://www.mediafire.com/..." />
                <span className="za-sub">MediaFire, Google Drive, YouTube, atau host lain. Dibuka di tab baru.</span>
              </label>
              <label className="za-field">Urutan
                <input className="za-input" name="sort_order" type="number" min={0} max={9999} defaultValue={editing?.sort_order ?? 0} />
              </label>
              <label className="za-field">Status
                <span className="za-check"><input type="checkbox" name="is_published" defaultChecked={editing?.is_published ?? true} /> Tayangkan di Dashboard VIP</span>
              </label>            </>}
            {error && <p className="za-form-error za-full" role="alert">{error}</p>}
            <div className="za-dialog-actions za-full">
              <button className="za-button za-secondary" type="button" disabled={busy} onClick={() => open(null)}>Batal</button>
              <button className={`za-button ${removing ? 'za-danger' : 'za-primary'}`} type="submit" disabled={busy}>
                {removing ? busy ? 'Menghapus…' : 'Hapus Tutorial' : busy ? 'Menyimpan…' : 'Simpan Tutorial'}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
    </section>
  );
}
