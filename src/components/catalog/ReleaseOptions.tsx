import type { Language } from '@/lib/preferences';
import { appDownloadPath, type AppRelease } from '@/types/app-release';

const dateOptions = { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' } as const;
const releaseDates = {
  id: new Intl.DateTimeFormat('id-ID', dateOptions),
  en: new Intl.DateTimeFormat('en-US', dateOptions),
};

export function ReleaseOptions({ slug, releases, plan, language = 'id' }: { slug: string; releases: AppRelease[]; plan: 'Free' | 'VIP'; language?: Language }) {
  const english = language === 'en';
  const releaseDate = releaseDates[language];
  const latest = english ? 'Latest' : 'Terbaru';
  const initial = english ? 'Initial release' : 'Versi awal';
  return <ul className="grid gap-2">
    {releases.map((release, index) => <li key={release.id}>
      <a href={appDownloadPath(slug, release.id, plan)} className="grid min-h-11 gap-1 rounded-xl border border-line bg-surface p-3 hover:border-brand [overflow-wrap:anywhere]">
        <span className="font-bold">{english ? 'Download version' : 'Unduh versi'} {release.version}</span>
        <span className="text-sm text-secondary">
          {[index === 0 ? latest : '', release.initial ? initial : release.label, releaseDate.format(new Date(release.publishedAt))].filter(Boolean).join(' · ')}
        </span>
      </a>
    </li>)}
  </ul>;
}
