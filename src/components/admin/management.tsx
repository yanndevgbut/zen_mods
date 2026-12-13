'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import { renameAdminUser, setAdminUserPlan } from '@/app/admin/actions';
import { moderateAdminUser } from '@/app/admin/users/moderation-actions';
import { mutationFailure, plans, type AdminUser } from '@/data/admin';
import { StatusBadge } from './catalog-table';
import { AdminDialog } from './dialog';
import { LiveUserSearch, useLiveUserSearch } from './live-user-search';
import { useAdminActions } from './shell';
const pointFormat = new Intl.NumberFormat('id-ID');
const userName = (user: AdminUser) => user.display_name?.trim() || user.account_name || 'Nama tidak tersedia';

const moderation = {
  ban: { title: 'Blokir Akun', button: 'Blokir', success: 'Akun diblokir', description: 'Akun tidak dapat masuk atau menggunakan sesi lama. Pemblokiran berlaku sampai dicabut.' },
  unban: { title: 'Cabut Blokir Akun', button: 'Cabut blokir', success: 'Blokir akun dicabut', description: 'Pengguna dapat masuk kembali. Sesi lama tidak akan dipulihkan.' },
  delete: { title: 'Hapus Akun Permanen', button: 'Hapus permanen', success: 'Akun dihapus permanen', description: 'Akun login, profil, request, pesan masuk, dan penilaian akun ini akan dihapus. Tindakan ini tidak dapat dibatalkan.' },
} as const;
type UserField = 'name' | 'plan' | keyof typeof moderation;

export function UsersView({ users, query, lookupError, children }: { users: AdminUser[]; query: string; lookupError?: string; children: ReactNode }) {
  const search = useLiveUserSearch('/admin/users', query);
  const { notify } = useAdminActions();
  const [editing, setEditing] = useState<{ user: AdminUser; field: UserField } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const moderationDetails = editing && editing.field !== 'name' && editing.field !== 'plan' ? moderation[editing.field] : null;

  function openEditor(user: AdminUser | null, field: UserField = 'name') {
    setError('');
    setEditing(user ? { user, field } : null);
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !editing) return;
    const fields = new FormData(event.currentTarget);
    const { field, user } = editing;
    setBusy(true);
    setError('');
    try {
      const result = field === 'plan'
        ? await setAdminUserPlan(user.id, String(fields.get('plan') ?? ''))
        : field === 'name'
          ? await renameAdminUser(user.id, String(fields.get('displayName') ?? ''))
          : await moderateAdminUser(user.id, field, String(fields.get('reason') ?? ''), String(fields.get('confirmation') ?? ''));
      if (!result.ok) { setError(result.error); return; }
      notify(moderationDetails?.success ?? (field === 'plan' ? 'Paket pengguna diperbarui' : 'Nama tampilan diperbarui'));
      openEditor(null);
    } catch { setError(mutationFailure); }
    finally { setBusy(false); }
  }

  return (
    <section className="za-panel" aria-labelledby="za-users">
      <div className="za-panel-head"><div><h2 id="za-users">Profil Pengguna</h2><p className="za-sub">Role dan ZEN Points hanya dapat diubah melalui administrasi database.</p></div><LiveUserSearch search={search} label="Cari pengguna" />{!search.pending && !lookupError && <p className="za-sub za-mono">{users.length} pengguna</p>}</div>
      {search.pending ? <p className="za-sub" aria-hidden="true">Mencari…</p> : lookupError ? <p className="za-form-error" role="alert">{lookupError}</p> : <>
      <div className="za-table-scroll" tabIndex={0} role="region" aria-label="Tabel pengguna">
        <table className="za-table za-users-table">
          <thead><tr><th scope="col">Pengguna</th><th scope="col">Role</th><th scope="col">ZEN Points</th><th scope="col">Paket</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead>
          <tbody>{users.map((user) => (
            <tr key={user.id}>
              <td className="za-user-identity"><strong>{userName(user)}</strong><div className="za-sub">{user.email || 'Email tidak tersedia'}</div></td>
              <td>{user.role === 'Super Admin' ? <span className="za-tag">SUPER ADMIN</span> : user.role}</td>
              <td className="za-mono">{pointFormat.format(user.points)}</td>
              <td><StatusBadge label={user.plan} tone={user.plan === 'VIP' ? 'review' : 'draft'} /></td>
              <td><StatusBadge label={user.banned ? 'Diblokir' : 'Aktif'} tone={user.banned ? 'danger' : 'live'} /></td>
              <td><div className="za-row-buttons">
                <button className="za-icon-button" type="button" onClick={() => openEditor(user)} title="Edit nama tampilan" aria-label={`Edit nama tampilan ${userName(user)}`}><Pencil size={15} /></button>
                <button className="za-button za-secondary" type="button" onClick={() => openEditor(user, 'plan')} aria-label={`Ubah paket ${userName(user)}`}>Ubah paket</button>
                {!user.moderation_protected && <>
                  <button className="za-button za-secondary" type="button" onClick={() => openEditor(user, user.banned ? 'unban' : 'ban')} aria-label={`${user.banned ? 'Cabut blokir' : 'Blokir'} ${userName(user)}`}>{user.banned ? 'Cabut blokir' : 'Blokir'}</button>
                  <button className="za-button za-secondary" type="button" onClick={() => openEditor(user, 'delete')} aria-label={`Hapus akun ${userName(user)}`}>Hapus akun</button>
                </>}
              </div></td>
            </tr>
          ))}{!users.length && <tr><td colSpan={6} className="za-empty">Tidak ada profil pengguna di halaman ini.</td></tr>}</tbody>
        </table>
      </div>
      {children}
      </>}
      {editing && <AdminDialog title={moderationDetails?.title ?? (editing.field === 'plan' ? 'Ubah Paket Pengguna' : 'Edit Nama Tampilan')} compact busy={busy} onClose={() => openEditor(null)}>
        <form className="za-editor" onSubmit={saveUser}>
          {moderationDetails ? <>
            <p className="za-sub za-full">Pengguna: <strong>{userName(editing.user)}</strong>{editing.user.email ? ` (${editing.user.email})` : ''}</p>
            <p className="za-sub za-full">{moderationDetails.description}</p>
            <label className="za-field za-full">Alasan internal<input name="reason" className="za-input" required maxLength={500} disabled={busy} /><span className="za-sub">Disimpan dalam audit, tidak ditampilkan kepada pengguna.</span></label>
            {editing.field === 'delete' && <label className="za-field za-full">Ketik HAPUS untuk mengonfirmasi<input name="confirmation" className="za-input" required pattern="HAPUS" maxLength={5} autoComplete="off" disabled={busy} /></label>}
          </> : editing.field === 'plan' ? <>
            <p className="za-sub za-full">Pengguna: {userName(editing.user)}</p>
            <label className="za-field za-full">Paket<select name="plan" className="za-input" required disabled={busy} defaultValue={editing.user.plan}>{plans.map((plan) => <option key={plan}>{plan}</option>)}</select><span className="za-sub">Paket VIP memberi akses ke unduhan Free dan VIP.</span></label>
          </> : <label className="za-field za-full">Nama Tampilan<input name="displayName" className="za-input" disabled={busy} maxLength={100} defaultValue={editing.user.display_name ?? ''} /></label>}
          {error && <p className="za-form-error za-full" role="alert">{error}</p>}
          <div className="za-dialog-actions za-full"><button className="za-button za-secondary" type="button" disabled={busy} onClick={() => openEditor(null)}>Batal</button><button className={`za-button ${editing.field === 'delete' || editing.field === 'ban' ? 'za-danger' : 'za-primary'}`} type="submit" disabled={busy}>{busy ? 'Menyimpan…' : moderationDetails?.button ?? 'Simpan'}</button></div>
        </form>
      </AdminDialog>}
    </section>
  );
}
