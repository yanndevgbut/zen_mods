import 'server-only';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { catalogAppPath, isCatalogSlug, isReservedCatalogSlug } from '@/lib/catalog-path';
import { getPreferences } from '@/lib/preferences-server';
import { appMetaDescription, defaultOgImage, siteName, siteUrl, socialImage } from '@/lib/seo';
import { toAppItem } from './catalog';
import { createClient } from './server';

const getCatalogDetail = cache(async (slug: string, legacy: boolean) => {
  if (!isCatalogSlug(slug) || legacy !== isReservedCatalogSlug(slug)) notFound();
  const supabase = await createClient({ readOnly: true });
  if (!supabase) notFound();
  const { data, error } = await supabase.from('apps').select('*').eq('slug', slug).eq('status', 'Live').maybeSingle();
  if (error) throw new Error('Catalog detail unavailable');
  if (!data) notFound();
  return { app: toAppItem(data), supabase };
});

export type CatalogDetailProps = { params: Promise<{ slug: string }> };

export async function loadCatalogDetail({ params }: CatalogDetailProps, legacy = false) {
  return getCatalogDetail((await params).slug, legacy);
}

export async function catalogDetailMetadata(props: CatalogDetailProps, legacy = false): Promise<Metadata> {
  const [{ app }, { language }] = await Promise.all([loadCatalogDetail(props, legacy), getPreferences()]);
  const description = appMetaDescription(app, language);
  const path = catalogAppPath(app.slug);
  const url = new URL(path, siteUrl);
  const image = socialImage(app.banner || app.icon, defaultOgImage);
  const title = `${app.name} Mod ${app.version}`;
  return {
    title: app.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${siteName}`,
      description,
      url,
      siteName,
      type: 'website',
      locale: language === 'en' ? 'en_US' : 'id_ID',
      images: [{ url: image, alt: `${app.name} mod ${app.version}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${siteName}`,
      description,
      images: [{ url: image, alt: `${app.name} mod ${app.version}` }],
    },
  };
}
