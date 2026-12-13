'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { publishAdminAppRelease } from '@/app/admin/actions';
import { releaseLabelMaxLength, releaseLabelOptions, releaseVersionMaxLength } from '@/app/admin/release-fields';
import type { AppItem } from '@/types/app';
import { CatalogIconField } from './catalog-icon-field';
import { CatalogVerification } from './catalog-verification';
import { AdminDialog } from './dialog';
import { AdminSearch, useAdminActions } from './shell';

type ReleaseApp = Pick<AppItem, 'id' | 'name' | 'developer' | 'version' | 'status' | 'icon'>;

export function UpdateAppsView({ apps, query, children }: { apps: ReleaseApp[]; query: string; children: ReactNode }) {
  const [selected, setSelected] = useState<ReleaseApp>();
  const { notify } = useAdminActions();

  return (
    <section className="za-panel" aria-labelledby="za-update-apps-title">
      <div className="za-panel-head">
        <div>
          <h2 id="za-update-apps-title">Rilis aplikasi</h2>
          <p className="za-sub">Pilih aplikasi untuk memperbarui versi dan link unduhan. Versi boleh tetap sama untuk rilis perbaikan.</p>
        </div>
        <AdminSearch path="/admin/update-apps" query={query} label="Cari aplikasi untuk diperbarui" placeholder="Cari mod atau versi..." className="za-release-search" />
      </div>
      <div className="za-table-scroll" tabIndex={0} role="region" aria-label="Daftar aplikasi untuk diperbarui">
        <table className="za-table za-release-table">
          <thead><tr><th scope="col">Aplikasi</th><th scope="col">Versi saat ini</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead>
          <tbody>
            {apps.map((app) => (
              <tr key={app.id}>
                <td><strong>{app.name}</strong><div className="za-sub">{app.developer}</div></td>
                <td className="za-mono">{app.version}</td>
                <td>{app.status}</td>
                <td><button className="za-button za-secondary" type="button" onClick={() => setSelected(app)} aria-label={`Siapkan rilis ${app.name}`}>Siapkan rilis</button></td>
              </tr>
            ))}
            {!apps.length && <tr><td className="za-empty" colSpan={4}>Tidak ada mod yang cocok.</td></tr>}
          </tbody>
        </table>
      </div>
      {children}
      {selected && <ReleaseEditor key={selected.id} app={selected} onClose={() => setSelected(undefined)} onPublished={(version) => {
        notify(`${selected.name} ${version} berhasil dirilis`);
        setSelected(undefined);
      }} />}
    </section>
  );
}

function ReleaseEditor({ app, onClose, onPublished }: { app: ReleaseApp; onClose: () => void; onPublished: (version: string) => void }) {
  const [label, setLabel] = useState<string>(releaseLabelOptions[0]);
  const [draft, setDraft] = useState<FormData>();

  function prepareRelease(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft) return;
    setDraft(new FormData(event.currentTarget));
  }

  return (
    <>
      <AdminDialog title="Siapkan rilis" onClose={onClose}>
        <form className="za-editor" onSubmit={prepareRelease}>
          <p className="za-full za-release-target"><strong>{app.name}</strong><br /><span className="za-sub">Versi saat ini: {app.version}. Status publikasi tetap {app.status}.</span></p>
          <label className="za-field">Versi rilis<input name="version" className="za-input za-mono" maxLength={releaseVersionMaxLength} required defaultValue={app.version} /></label>
          <label className="za-field">Label rilis
            <select name="label" className="za-input" value={label} onChange={(event) => setLabel(event.target.value)}>
              {releaseLabelOptions.map((option) => <option key={option}>{option}</option>)}
              <option value="custom">Kustom</option>
            </select>
          </label>
          <label className="za-field za-full" hidden={label !== 'custom'}>Label kustom<input name="customLabel" className="za-input" maxLength={releaseLabelMaxLength} required={label === 'custom'} disabled={label !== 'custom'} /></label>
          <label className="za-field za-full">Link Free<input name="freeLink" className="za-input" type="url" maxLength={2048} required placeholder="https://" autoComplete="off" spellCheck={false} /><span className="za-sub">Wajib. Gunakan HTTPS dari domain publik.</span></label>
          <label className="za-field za-full">Link VIP<input name="vipLink" className="za-input" type="url" maxLength={2048} required placeholder="https://" autoComplete="off" spellCheck={false} /><span className="za-sub">Wajib. Gunakan HTTPS dari domain publik.</span></label>
          <CatalogIconField current={app.icon} optional />
          <label className="za-full"><input type="checkbox" name="showUploader" /> Tampilkan username saya di detail mod</label>
          <div className="za-dialog-actions za-full">
            <button className="za-button za-secondary" type="button" onClick={onClose}>Batal</button>
            <button className="za-button za-primary" type="submit">Lanjut ke verifikasi</button>
          </div>
        </form>
      </AdminDialog>
      {draft && <CatalogVerification
        title="Verifikasi Publikasi Rilis"
        description={`Rilis ${app.name} ${String(draft.get('version')).trim()} akan dipublikasikan. Masukkan kode terbaru dari authenticator. Setiap rilis memerlukan kode baru.`}
        submitLabel="Verifikasi dan Publikasikan"
        onBack={() => setDraft(undefined)}
        onVerify={(verification) => publishAdminAppRelease(app.id, draft, verification)}
        onSuccess={() => onPublished(String(draft.get('version')).trim())}
      />}
    </>
  );
}
