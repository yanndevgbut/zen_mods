import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Crown, Download, Play } from 'lucide-react';
import { getPreferences } from '@/lib/preferences-server';
import { CatalogAppLink } from '@/components/catalog/CatalogAppLink';
import { createClient } from '@/lib/supabase/server';
import { getStoreAccount } from '@/lib/supabase/auth';
import { getAppReleases } from '@/lib/supabase/app-releases';
import { VersionDownload } from '@/components/catalog/VersionDownload';
import { getStoreCopy } from '@/components/catalog/store-copy';

export const dynamic = 'force-dynamic';
const copy = {
  id: {
    back: 'Kembali ke katalog',
    plan: 'Paket VIP aktif',
    heading: 'Dashboard VIP',
    account: (name: string) => `Aplikasi khusus VIP untuk akun ${name}.`,
    apps: 'Aplikasi khusus VIP',
    loadError: 'Katalog VIP belum dapat dimuat.',
    empty: 'Belum ada aplikasi VIP yang diterbitkan.',
    download: 'Unduh APK',
    tutorials: 'Tutorial Mod',
    tutorialsHint: 'Panduan langkah demi langkah untuk memasang dan memakai mod.',
    tutorialEmpty: 'Belum ada tutorial yang diterbitkan.',
    tutorialLoadError: 'Tutorial belum dapat dimuat.',
    watch: 'Tonton',
  },
  en: {
    back: 'Back to catalog',
    plan: 'VIP plan active',
    heading: 'VIP dashboard',
    account: (name: string) => `VIP-only apps for ${name}.`,
    apps: 'VIP-only apps',
    loadError: 'Could not load the VIP catalog.',
    empty: 'No VIP apps have been published yet.',
    download: 'Download APK',
    tutorials: 'Mod tutorials',
    tutorialsHint: 'Step-by-step guides for installing and using mods.',
    tutorialEmpty: 'No tutorials have been published yet.',
    tutorialLoadError: 'Could not load the tutorials.',
    watch: 'Watch',
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getPreferences();
  return { title: copy[language].heading, robots: { index: false, follow: false } };
}

export default async function VipPage() {
  const supabase = await createClient({ readOnly: true });
  if (!supabase) redirect('/');
  const result = await getStoreAccount(supabase);
  if (result.status === 'unavailable') {
    const { language } = await getPreferences();
    const text = getStoreCopy(language);
    return <main id="main-content" className="mx-auto grid max-w-4xl gap-4 px-4 py-8">
      <h1 className="text-2xl font-extrabold">{copy[language].heading}</h1>
      <p role="status" className="text-secondary">{text.planUnavailable}</p>
      <form action="/vip"><button type="submit" className="min-h-11 w-fit content-center text-[var(--accent-text)]">{text.retry}</button></form>
    </main>;
  }
  if (result.status !== 'ready' || result.account.plan !== 'VIP') redirect('/');
  const { account } = result;
  const [{ data: apps, error }, releases, { data: tutorials, error: tutorialError }, { language }] = await Promise.all([
    supabase.from('apps').select('id, slug, name, developer, version, size_mb').eq('status', 'Live').eq('access_plan', 'VIP').order('created_at', { ascending: false }),
    getAppReleases(supabase),
    supabase.from('vip_tutorials').select('id, title, description, video_url, sort_order, is_published, created_at, updated_at').eq('is_published', true).order('sort_order').order('created_at', { ascending: false }),
    getPreferences(),
  ]);
  const text = copy[language];

  return <main id="main-content" className="mx-auto grid max-w-4xl gap-7 px-4 py-8">
    <Link href="/" className="min-h-11 content-center text-secondary">{text.back}</Link>
    <header className="grid gap-3 rounded-2xl border border-line bg-surface p-5">
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand px-3 py-1 text-sm text-[var(--accent-text)]"><Crown size={17} aria-hidden /> {text.plan}</span>
      <h1 className="text-2xl font-extrabold">{text.heading}</h1>
      <p className="text-secondary [overflow-wrap:anywhere]">{text.account(account.name)}</p>
    </header>
    <section className="grid gap-3" aria-labelledby="vip-apps">
      <h2 id="vip-apps" className="text-lg font-bold">{text.apps}</h2>
      {error ? <p role="status" className="text-secondary">{text.loadError}</p> : !apps?.length ? <p className="text-secondary">{text.empty}</p> :
        <ul className="grid gap-3">{apps.map((app) => <li key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4">
          <div className="min-w-0 [overflow-wrap:anywhere]"><h3 className="font-bold"><CatalogAppLink slug={app.slug} language={language} className="inline-block pr-8 hover:underline">{app.name}</CatalogAppLink></h3><p className="text-sm text-secondary">{app.developer} · {app.version} · {app.size_mb} MB</p></div>
          <VersionDownload plan="VIP" slug={app.slug} name={app.name} releases={releases?.[app.id]} language={language} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-[color:var(--accent-contrast)]"><Download size={16} aria-hidden /> {text.download}</VersionDownload>
        </li>)}</ul>}
    </section>
    <section className="grid gap-3" aria-labelledby="vip-tutorials">
      <h2 id="vip-tutorials" className="text-lg font-bold">{text.tutorials}</h2>
      <p className="text-sm text-secondary">{text.tutorialsHint}</p>
      {tutorialError ? <p role="status" className="text-secondary">{text.tutorialLoadError}</p> : !tutorials?.length ? <p className="text-secondary">{text.tutorialEmpty}</p> :
        <ul className="grid gap-3">{tutorials.map((tutorial) => <li key={tutorial.id} className="grid gap-3 rounded-xl border border-line bg-surface p-4">
          <div className="grid gap-1 [overflow-wrap:anywhere]"><h3 className="font-bold">{tutorial.title}</h3>{tutorial.description && <p className="text-sm text-secondary">{tutorial.description}</p>}</div>
          <a href={tutorial.video_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-[color:var(--accent-contrast)]"><Play size={16} aria-hidden /> {text.watch}</a>
        </li>)}</ul>}
    </section>
  </main>;
}
