'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Inbox, MessageSquare, Pencil, X } from 'lucide-react';
import { renameAdminUser, reviewAdminRequest, setAdminUserPlan } from '@/app/admin/actions';
import { moderateAdminUser } from '@/app/admin/users/moderation-actions';
import { mutationFailure, plans, type AdminRequest, type AdminUser, type RequestDecision } from '@/data/admin';
import { normalizeRequestLink } from '@/lib/request-link';
import { StatusBadge } from './catalog-table';
import { AdminDialog } from './dialog';
import { LiveUserSearch, useLiveUserSearch } from './live-user-search';
import { AdminLinkPending, AdminSearch, useAdminActions } from './shell';

const requestLabels = { pending: 'Menunggu', approved: 'Disetujui', in_progress: 'Dikerjakan', rejected: 'Ditolak' } as const;
type RequestFilter = 'pending' | 'in_progress' | 'all';
const pointFormat = new Intl.NumberFormat('id-ID');
const userName = (user: AdminUser) => user.display_name?.trim() || user.account_name || 'Nama tidak tersedia';

export function RequestsView({ requests, filter, filterLinks, query, children }: {
  requests: AdminRequest[];
  filter: RequestFilter;
  filterLinks: Record<RequestFilter, string>;
  query: string;
  children: ReactNode;
}) {
  const { notify } = useAdminActions();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function decide(id: string, status: RequestDecision) {
    if (busy) return;
    setBusy(id);
    setError('');
    try {
      const result = await reviewAdminRequest(id, status);
      if (!result.ok) { setError(result.error); return; }
      notify(status === 'in_progress' ? 'Request mulai dikerjakan' : status === 'approved' ? 'Request disetujui' : 'Request ditolak');
    } catch { setError(mutationFailure); }
    finally { setBusy(null); }
  }

  return (
    <section className="za-stack" aria-label="Moderasi request">
      <div className="za-panel-head za-request-head">
        <nav className="za-filters" aria-label="Filter antrean request">
          <Link className="za-filter" href={filterLinks.pending} prefetch={false} aria-current={filter === 'pending' ? 'true' : undefined}>Menunggu <AdminLinkPending /></Link>
          <Link className="za-filter" href={filterLinks.in_progress} prefetch={false} aria-current={filter === 'in_progress' ? 'true' : undefined}>Dikerjakan <AdminLinkPending /></Link>
          <Link className="za-filter" href={filterLinks.all} prefetch={false} aria-current={filter === 'all' ? 'true' : undefined}>Semua request <AdminLinkPending /></Link>
        </nav>
        <AdminSearch path="/admin/requests" query={query} filters={filter === 'pending' ? undefined : { filter }} label="Cari request" placeholder="Cari nama mod..." />
        <p className="za-sub za-mono">{requests.length} request</p>
      </div>
      {error && <p className="za-form-error" role="alert">{error}</p>}
      {requests.map((request) => {
        const appUrl = request.app_url && normalizeRequestLink(request.app_url);
        return <article className="za-panel za-request" key={request.id} aria-busy={busy === request.id}>
          <span className="za-request-icon"><MessageSquare size={19} aria-hidden="true" /></span>
          <div className="za-request-body"><h2>{request.app_name}</h2><p className="za-sub">{request.kind === 'update' ? 'Pembaruan' : 'Mod baru'} · <bdi>{request.requester?.display_name?.trim() || 'Pengguna ZEN MODS'}</bdi></p>{appUrl && <p><a href={appUrl} target="_blank" rel="noopener noreferrer">Buka {new URL(appUrl).hostname} (tab baru)</a></p>}{request.mod_details && <p className="za-request-text"><strong>Bagian yang ingin dimodifikasi:</strong> {request.mod_details}</p>}<p className="za-request-text">{request.note}</p></div>
          {request.status === 'pending' ? <div className="za-request-actions">
            <button className="za-button za-secondary" disabled={busy !== null} onClick={() => decide(request.id, 'rejected')} aria-label={`Tolak request ${request.app_name}`}><X size={16} aria-hidden="true" />Tolak</button>
            <button className="za-button za-primary" disabled={busy !== null} onClick={() => decide(request.id, 'approved')} aria-label={`Setujui request ${request.app_name}`}><Check size={16} aria-hidden="true" />Setujui</button>
          </div> : <div className="za-request-actions">
            <StatusBadge label={requestLabels[request.status]} tone={request.status === 'in_progress' ? 'review' : request.status === 'approved' ? 'live' : 'danger'} />
            {request.status === 'approved' && <button className="za-button za-primary" type="button" disabled={busy !== null} onClick={() => decide(request.id, 'in_progress')} aria-label={`Mulai kerjakan ${request.app_name}`}>Mulai kerjakan</button>}
          </div>}
        </article>;
      })}
      {!requests.length && <div className="za-panel za-blank"><Inbox size={24} aria-hidden="true" /><h2>Tidak ada request di halaman ini</h2><p className="za-sub">{query ? 'Coba kata pencarian lain.' : filter === 'pending' ? 'Tidak ada request yang menunggu tinjauan di halaman ini.' : 'Pilih halaman sebelumnya jika tersedia.'}</p></div>}
      {children}
    </section>
  );
}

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
