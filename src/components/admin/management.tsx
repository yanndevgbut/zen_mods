'use client';

import { useState } from 'react';
import { Check, Inbox, MessageSquare, X } from 'lucide-react';
import { editableRoles, settingRows } from '@/data/admin';
import type { AdminSettings, EditableRole, RequestStatus } from '@/data/admin';
import { StatusBadge } from './catalog-table';
import { useAdminActions } from './shell';
import { useAdminState } from './state';

const requestLabels = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' } as const;
const pointFormat = new Intl.NumberFormat('id-ID');

export function RequestsView() {
  const { requests, update } = useAdminState();
  const { notify } = useAdminActions();
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const pendingCount = requests.filter((request) => request.status === 'pending').length;
  const visible = filter === 'pending' ? requests.filter((request) => request.status === 'pending') : requests;

  function decide(id: string, status: Exclude<RequestStatus, 'pending'>) {
    update((current) => ({ ...current, requests: current.requests.map((request) => request.id === id && request.status === 'pending' ? { ...request, status } : request) }));
    notify(status === 'approved' ? 'Request disetujui' : 'Request ditolak');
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
      {visible.map((request) => (
        <article className="za-panel za-request" key={request.id}>
          <span className="za-request-icon"><MessageSquare size={19} aria-hidden="true" /></span>
          <div className="za-request-body"><h2>{request.app}</h2><p className="za-sub">{request.user}</p><p>{request.note}</p></div>
          {request.status === 'pending' ? <div className="za-request-actions">
            <button className="za-button za-secondary" onClick={() => decide(request.id, 'rejected')} aria-label={`Tolak request ${request.app}`}><X size={16} aria-hidden="true" />Tolak</button>
            <button className="za-button za-primary" onClick={() => decide(request.id, 'approved')} aria-label={`Setujui request ${request.app}`}><Check size={16} aria-hidden="true" />Setujui</button>
          </div> : <StatusBadge label={requestLabels[request.status]} tone={request.status === 'approved' ? 'live' : 'danger'} />}
        </article>
      ))}
      {!visible.length && <div className="za-panel za-blank"><Inbox size={24} aria-hidden="true" /><h2>Antrean kosong</h2><p className="za-sub">Tidak ada request yang menunggu tinjauan.</p></div>}
    </section>
  );
}

export function UsersView() {
  const { users, update } = useAdminState();
  const { notify } = useAdminActions();

  function changeRole(id: string, role: EditableRole) {
    update((current) => ({ ...current, users: current.users.map((user) => user.id === id && user.role !== 'Super Admin' ? { ...user, role } : user) }));
    notify(`Role pengguna diubah menjadi ${role}`);
  }

  return (
    <section className="za-panel" aria-labelledby="za-users">
      <div className="za-panel-head"><h2 id="za-users">Daftar Pengguna Terdaftar</h2><p className="za-sub za-mono">{users.length} pengguna</p></div>
      <div className="za-table-scroll" tabIndex={0} role="region" aria-label="Tabel pengguna">
        <table className="za-table za-users-table">
          <thead><tr><th scope="col">Pengguna</th><th scope="col">Role</th><th scope="col">ZEN Points</th><th scope="col">Status</th></tr></thead>
          <tbody>{users.map((user) => (
            <tr key={user.id}>
              <td><strong>{user.name}</strong><div className="za-sub">{user.email}</div></td>
              <td>{user.role === 'Super Admin' ? <span className="za-tag">SUPER ADMIN</span> : <select className="za-input za-role-select" aria-label={`Role ${user.name}`} value={user.role} onChange={(event) => changeRole(user.id, event.target.value as EditableRole)}>{editableRoles.map((role) => <option key={role}>{role}</option>)}</select>}</td>
              <td className="za-mono">{pointFormat.format(user.points)}</td>
              <td><StatusBadge label="Aktif" tone="live" /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

export function SettingsView() {
  const { settings, update } = useAdminState();
  const { notify } = useAdminActions();

  function toggle(key: keyof AdminSettings) {
    update((current) => ({ ...current, settings: { ...current.settings, [key]: !current.settings[key] } }));
    notify('Pengaturan diperbarui');
  }

  return (
    <section className="za-panel za-settings" aria-labelledby="za-settings">
      <div className="za-panel-head"><h2 id="za-settings">Preferensi Sistem</h2><span className="za-tag">LOKAL</span></div>
      {settingRows.map(({ key, detail, label }) => (
        <div className="za-setting" key={key}>
          <div><h3 id={`za-setting-${key}`}>{label}</h3><p className="za-sub" id={`za-setting-detail-${key}`}>{detail}</p></div>
          <button type="button" className="za-switch" role="switch" aria-checked={settings[key]} aria-labelledby={`za-setting-${key}`} aria-describedby={`za-setting-detail-${key}`} onClick={() => toggle(key)}><span /></button>
        </div>
      ))}
      <p className="za-demo-note">Preferensi disimpan di browser ini. Tidak mengubah layanan publik atau menjalankan pemindaian file.</p>
    </section>
  );
}
