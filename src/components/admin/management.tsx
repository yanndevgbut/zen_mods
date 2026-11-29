'use client';

import { useState, type FormEvent } from 'react';
import { Check, Inbox, MessageSquare, Pencil, X } from 'lucide-react';
import { renameAdminUser, reviewAdminRequest, setAdminUserPlan } from '@/app/admin/actions';
import { mutationFailure, plans, type AdminRequest, type AdminUser, type RequestDecision } from '@/data/admin';
import { StatusBadge } from './catalog-table';
import { AdminDialog } from './dialog';
import { useAdminActions } from './shell';

const requestLabels = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' } as const;
const pointFormat = new Intl.NumberFormat('id-ID');

export function RequestsView({ requests }: { requests: AdminRequest[] }) {
  const { notify } = useAdminActions();
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const pendingCount = requests.filter((request) => request.status === 'pending').length;
  const visible = filter === 'pending' ? requests.filter((request) => request.status === 'pending') : requests;

  async function decide(id: string, status: RequestDecision) {
    if (busy) return;
    setBusy(id);
    setError('');
    try {
      const result = await reviewAdminRequest(id, status);
      if (!result.ok) { setError(result.error); return; }
      notify(status === 'approved' ? 'Request disetujui' : 'Request ditolak');
    } catch { setError(mutationFailure); }
    finally { setBusy(null); }
  }

  return (
    <section className="za-stack" aria-label="Moderasi request">
      <div className="za-panel-head za-request-head">
        <div className="za-filters" role="group" aria-label="Filter antrean request">
          <button className="za-filter" aria-pressed={filter === 'pending'} onClick={() => setFilter('pending')}>Menunggu ({pendingCount})</button>
          <button className="za-filter" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Semua request</button>
        </div>
        <p className="za-sub za-mono">{visible.length} request</p>
      </div>
      {error && <p className="za-form-error" role="alert">{error}</p>}
      {visible.map((request) => (
        <article className="za-panel za-request" key={request.id} aria-busy={busy === request.id}>
          <span className="za-request-icon"><MessageSquare size={19} aria-hidden="true" /></span>
          <div className="za-request-body"><h2>{request.app_name}</h2><p className="za-sub">{request.kind === 'update' ? 'Pembaruan' : 'Mod baru'} · {request.requester?.display_name ?? request.requester_id}</p><p>{request.note}</p></div>
          {request.status === 'pending' ? <div className="za-request-actions">
            <button className="za-button za-secondary" disabled={busy !== null} onClick={() => decide(request.id, 'rejected')} aria-label={`Tolak request ${request.app_name}`}><X size={16} aria-hidden="true" />Tolak</button>
            <button className="za-button za-primary" disabled={busy !== null} onClick={() => decide(request.id, 'approved')} aria-label={`Setujui request ${request.app_name}`}><Check size={16} aria-hidden="true" />Setujui</button>
          </div> : <StatusBadge label={requestLabels[request.status]} tone={request.status === 'approved' ? 'live' : 'danger'} />}
        </article>
      ))}
      {!visible.length && <div className="za-panel za-blank"><Inbox size={24} aria-hidden="true" /><h2>Antrean kosong</h2><p className="za-sub">{filter === 'pending' ? 'Tidak ada request yang menunggu tinjauan.' : 'Belum ada request.'}</p></div>}
    </section>
  );
}

export function UsersView({ users }: { users: AdminUser[] }) {
  const { notify } = useAdminActions();
  const [editing, setEditing] = useState<{ user: AdminUser; field: 'name' | 'plan' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function openEditor(user: AdminUser | null, field: 'name' | 'plan' = 'name') {
    setError('');
    setEditing(user ? { user, field } : null);
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !editing) return;
    const fields = new FormData(event.currentTarget);
    const editingPlan = editing.field === 'plan';
    setBusy(true);
    setError('');
    try {
      const result = editingPlan
        ? await setAdminUserPlan(editing.user.id, String(fields.get('plan') ?? ''))
        : await renameAdminUser(editing.user.id, String(fields.get('displayName') ?? ''));
      if (!result.ok) { setError(result.error); return; }
      notify(editingPlan ? 'Paket pengguna diperbarui' : 'Nama tampilan diperbarui');
      openEditor(null);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  return (
    <section className="za-panel" aria-labelledby="za-users">
      <div className="za-panel-head"><div><h2 id="za-users">Profil Pengguna</h2><p className="za-sub">Role dan ZEN Points hanya dapat diubah melalui administrasi database.</p></div><p className="za-sub za-mono">{users.length} pengguna</p></div>
      <div className="za-table-scroll" tabIndex={0} role="region" aria-label="Tabel pengguna">
        <table className="za-table za-users-table">
          <thead><tr><th scope="col">Pengguna</th><th scope="col">Role</th><th scope="col">ZEN Points</th><th scope="col">Paket</th><th scope="col">Aksi</th></tr></thead>
          <tbody>{users.map((user) => (
            <tr key={user.id}>
              <td><strong>{user.display_name ?? 'Tanpa nama'}</strong><div className="za-sub za-mono">{user.id}</div></td>
              <td>{user.role === 'Super Admin' ? <span className="za-tag">SUPER ADMIN</span> : user.role}</td>
              <td className="za-mono">{pointFormat.format(user.points)}</td>
              <td><StatusBadge label={user.plan} tone={user.plan === 'VIP' ? 'review' : 'draft'} /></td>
              <td><div className="za-row-buttons">
                <button className="za-icon-button" type="button" onClick={() => openEditor(user)} title="Edit nama tampilan" aria-label={`Edit nama tampilan ${user.display_name ?? user.id}`}><Pencil size={15} /></button>
                <button className="za-button za-secondary" type="button" onClick={() => openEditor(user, 'plan')} aria-label={`Ubah paket ${user.display_name ?? user.id}`}>Ubah paket</button>
              </div></td>
            </tr>
          ))}{!users.length && <tr><td colSpan={5} className="za-empty">Belum ada profil pengguna.</td></tr>}</tbody>
        </table>
      </div>
      {editing && <AdminDialog title={editing.field === 'plan' ? 'Ubah Paket Pengguna' : 'Edit Nama Tampilan'} compact busy={busy} onClose={() => openEditor(null)}>
        <form className="za-editor" onSubmit={saveUser}>
          {editing.field === 'plan' ? <>
            <p className="za-sub za-full">Pengguna: {editing.user.display_name ?? editing.user.id}</p>
            <label className="za-field za-full">Paket<select name="plan" className="za-input" required disabled={busy} defaultValue={editing.user.plan}>{plans.map((plan) => <option key={plan}>{plan}</option>)}</select><span className="za-sub">Paket VIP memberi akses ke unduhan Free dan VIP.</span></label>
          </> : <label className="za-field za-full">Nama Tampilan<input name="displayName" className="za-input" disabled={busy} maxLength={100} defaultValue={editing.user.display_name ?? ''} /></label>}
          {error && <p className="za-form-error za-full" role="alert">{error}</p>}
          <div className="za-dialog-actions za-full"><button className="za-button za-secondary" type="button" disabled={busy} onClick={() => openEditor(null)}>Batal</button><button className="za-button za-primary" type="submit" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
        </form>
      </AdminDialog>}
    </section>
  );
}

export function SettingsView() {
  return (
    <section className="za-panel za-blank" aria-labelledby="za-settings">
      <h2 id="za-settings">Pengaturan belum tersedia</h2>
      <p className="za-sub">Pemindaian APK, kontrol request publik, dan mode pemeliharaan belum dapat diatur dari konsol ini.</p>
    </section>
  );
}
