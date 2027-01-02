import Image from 'next/image';
import Link from 'next/link';
import { Check, ChevronLeft } from 'lucide-react';
import { catalogAppPath } from '@/lib/catalog-path';
import { getPreferences } from '@/lib/preferences-server';
import { appJsonLd, siteUrl } from '@/lib/seo';
import { getAppReleases } from '@/lib/supabase/app-releases';
import { getStoreAccount } from '@/lib/supabase/auth';
import { getModRatings } from '@/lib/supabase/mod-ratings';
import type { createClient } from '@/lib/supabase/server';
import type { AppItem } from '@/types/app';
import { AppDownload, AppIcon, VipBadge } from './AppControls';
import { JsonLd } from '@/components/JsonLd';
import { ModRating, RatingStars } from './ModRating';
import { getStoreCopy } from './store-copy';

export async function AppDetail({ app, supabase }: { app: AppItem; supabase: Awaited<ReturnType<typeof createClient>> }) {
  const [{ language }, account, releases, ratings] = await Promise.all([
    getPreferences(), getStoreAccount(supabase), getAppReleases(supabase, app.id), getModRatings(supabase, [app.id]),
  ]);
  const text = getStoreCopy(language);
  const plan = account.status === 'ready' ? account.account.plan : null;
  const appReleases = releases?.[app.id];
  const latestRelease = appReleases?.[0];
  const rating = ratings[app.id];

  return <div className="store-shell">
    <JsonLd data={appJsonLd(app, `${siteUrl}${catalogAppPath(app.slug)}`, language, rating ? { average: rating.average, count: rating.count } : undefined)} />
    <header className="store-header"><div className="store-wrap store-topbar">
      <Link href="/" className="store-brand"><Image src="/zen.svg" alt="" width={32} height={32} unoptimized /> ZEN MODS</Link>
    </div></header>
    <main id="main-content" tabIndex={-1} className="store-wrap store-detail-page">
      <Link href="/" className="store-account-back"><ChevronLeft size={18} aria-hidden />{language === 'id' ? 'Kembali' : 'Back'}</Link>
      <article className="store-detail-card">
        <header className="store-detail-head">
          <AppIcon app={app} size={68} />
          <div>
            <h1>{app.name}</h1><p>{app.developer}</p>
            <small>{latestRelease?.version ?? app.version}{latestRelease && !latestRelease.initial ? ` · ${latestRelease.label}` : ''}</small>
            {latestRelease?.uploaderDisplayName && <p>{language === 'id' ? 'Diunggah oleh' : 'Uploaded by'} <bdi>{latestRelease.uploaderDisplayName}</bdi></p>}
          </div>
        </header>
        {app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}
        <AppDownload app={app} language={language} plan={plan} accountUnavailable={account.status === 'unavailable'} releases={appReleases} large />
        <dl className="store-metrics">
          <div><dt>{text.rating}</dt><dd><RatingStars language={language} rating={rating} /></dd></div>
          <div><dt>{text.size}</dt><dd>{app.sizeMb} MB</dd></div>
          <div><dt>{text.category}</dt><dd>{app.category}</dd></div>
        </dl>
        <ModRating language={language} appId={app.id} rating={rating} signedIn={!!plan} />
        {!!app.features.length && <section><h2>{text.features}</h2><ul className="store-features">{app.features.map((feature, index) => <li key={`${feature}-${index}`}><Check size={17} aria-hidden />{feature}</li>)}</ul></section>}
        <section><h2>{text.aboutApp}</h2><p className="store-description">{app.description}</p></section>
      </article>
    </main>
  </div>;
}
