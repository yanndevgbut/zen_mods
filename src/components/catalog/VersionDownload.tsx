'use client';

import { useId, useRef, type ReactNode } from 'react';
import type { Language } from '@/lib/preferences';
import { appDownloadPath, type AppRelease } from '@/types/app-release';
import { ReleaseOptions } from './ReleaseOptions';

export function VersionDownload({ slug, name, releases, className, children, plan, language = 'id' }: {
  slug: string; name: string; releases?: AppRelease[]; className: string; children: ReactNode; plan: 'Free' | 'VIP'; language?: Language;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const english = language === 'en';
  if (!releases?.length) return <button type="button" className={className} disabled title={english ? 'Could not load versions' : 'Daftar versi belum dapat dimuat'}>{english ? 'Download not ready' : 'Unduhan belum siap'}</button>;
  if (releases.length === 1) return <a className={className} href={appDownloadPath(slug, releases[0].id, plan)} aria-label={english ? `Download ${name}` : `Unduh ${name}`}>{children}</a>;

  return <>
    <button type="button" className={className} aria-label={english ? `Choose a version of ${name} to download` : `Pilih versi ${name} untuk diunduh`} aria-haspopup="dialog" onClick={() => {
      const panel = dialog.current;
      if (panel && !panel.open) panel.showModal();
    }}>{children}</button>
    <dialog ref={dialog} aria-labelledby={title} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-md overflow-auto rounded-2xl border border-line bg-canvas p-4 text-current shadow-xl backdrop:bg-black/70 sm:p-6" onClick={(event) => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      <div className="grid gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 [overflow-wrap:anywhere]"><h2 id={title} className="text-lg font-bold">{english ? 'Choose a version to download' : 'Pilih versi unduhan'}</h2><p className="text-sm text-secondary">{name}</p></div>
          <form method="dialog"><button className="min-h-11 rounded-lg border border-line px-3 text-sm">{english ? 'Close' : 'Tutup'}</button></form>
        </div>
        <ReleaseOptions slug={slug} releases={releases} plan={plan} language={language} />
      </div>
    </dialog>
  </>;
}
