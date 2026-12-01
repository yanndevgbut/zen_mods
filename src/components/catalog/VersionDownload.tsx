'use client';

import { useId, useRef, type ReactNode } from 'react';
import { appDownloadPath, type AppRelease } from '@/types/app-release';
import { ReleaseOptions } from './ReleaseOptions';

export function VersionDownload({ slug, name, releases, className, children }: {
  slug: string; name: string; releases?: AppRelease[]; className: string; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  if (!releases?.length) return <button type="button" className={className} disabled title="Daftar versi belum dapat dimuat">Unduhan belum siap</button>;
  if (releases.length === 1) return <a className={className} href={appDownloadPath(slug, releases[0].id)} aria-label={`Unduh ${name}`}>{children}</a>;

  return <>
    <button type="button" className={className} aria-label={`Pilih versi ${name} untuk diunduh`} aria-haspopup="dialog" onClick={() => {
      const panel = dialog.current;
      if (panel && !panel.open) panel.showModal();
    }}>{children}</button>
    <dialog ref={dialog} aria-labelledby={title} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-md overflow-auto rounded-2xl border border-line bg-canvas p-4 text-current shadow-xl backdrop:bg-black/70 sm:p-6" onClick={(event) => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      <div className="grid gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 [overflow-wrap:anywhere]"><h2 id={title} className="text-lg font-bold">Pilih versi unduhan</h2><p className="text-sm text-secondary">{name}</p></div>
          <form method="dialog"><button className="min-h-11 rounded-lg border border-line px-3 text-sm">Tutup</button></form>
        </div>
        <ReleaseOptions slug={slug} releases={releases} />
      </div>
    </dialog>
  </>;
}
