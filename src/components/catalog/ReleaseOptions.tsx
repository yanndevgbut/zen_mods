import { appDownloadPath, type AppRelease } from '@/types/app-release';

const releaseDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export function ReleaseOptions({ slug, releases }: { slug: string; releases: AppRelease[] }) {
  return <ul className="grid gap-2">
    {releases.map((release, index) => <li key={release.id}>
      <a href={appDownloadPath(slug, release.id)} className="grid min-h-11 gap-1 rounded-xl border border-line bg-surface p-3 hover:border-brand [overflow-wrap:anywhere]">
        <span className="font-bold">Unduh versi {release.version}</span>
        <span className="text-sm text-secondary">
          {[index === 0 ? 'Terbaru' : '', release.initial ? 'Versi awal' : release.label, releaseDate.format(new Date(release.publishedAt))].filter(Boolean).join(' · ')}
        </span>
      </a>
    </li>)}
  </ul>;
}
