import type { Metadata } from 'next';
import { Storefront } from '@/components/catalog/Storefront';
import { JsonLd } from '@/components/JsonLd';
import { getAppReleases } from '@/lib/supabase/app-releases';
import { getStoreAccount } from '@/lib/supabase/auth';
import { toAppItem } from '@/lib/supabase/catalog';
import { getModRatings } from '@/lib/supabase/mod-ratings';
import { createClient } from '@/lib/supabase/server';
import { getPreferences } from '@/lib/preferences-server';
import { defaultOgImage, homeJsonLd, siteName } from '@/lib/seo';
import './store.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getPreferences();
  const title = language === 'en' ? 'ZEN MODS — Apps and Games Catalog' : 'ZEN MODS — Katalog Aplikasi dan Game';
  const description = language === 'en'
    ? 'Browse Android apps and games. Check versions, file sizes, and mod features before downloading.'
    : 'Telusuri katalog aplikasi dan game Android. Lihat detail versi, ukuran, dan fitur mod sebelum mengunduh.';
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: '/' },
    openGraph: {
      title,
      description,
      url: '/',
      siteName,
      locale: language === 'en' ? 'en_US' : 'id_ID',
      type: 'website',
      images: [{ url: defaultOgImage, alt: siteName }],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function Home() {
  const supabase = await createClient({ readOnly: true });
  const [account, result, categories, releases, preferences] = await Promise.all([
    getStoreAccount(supabase, { includeInbox: true }),
    supabase?.from('apps').select('*').eq('status', 'Live').order('created_at', { ascending: false }),
    supabase?.from('categories').select('name').order('name'),
    getAppReleases(supabase),
    getPreferences(),
  ]);
  const apps = result?.data?.map(toAppItem) ?? [];
  const ratings = await getModRatings(supabase, apps.map(({ id }) => id));
  return <>
    <JsonLd data={homeJsonLd()} />
    <Storefront preferences={preferences} apps={apps} releases={releases} ratings={ratings} unavailable={!result || !!result.error} account={account.status === 'ready' ? account.account : null} accountUnavailable={account.status === 'unavailable'} categoryNames={categories?.data?.map(({ name }) => name) ?? []} />
  </>;
}
