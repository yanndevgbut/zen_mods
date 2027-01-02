import type { MetadataRoute } from 'next';
import { catalogAppPath } from '@/lib/catalog-path';
import { isValidProductSlug } from '@/lib/digital-products';
import { siteUrl } from '@/lib/seo';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/products`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/vip/pricing`, changeFrequency: 'monthly', priority: 0.7 },
  ];

  const supabase = await createClient({ readOnly: true });
  if (!supabase) return entries;

  const [apps, products] = await Promise.all([
    supabase.from('apps').select('slug, created_at').eq('status', 'Live').order('created_at', { ascending: false }),
    supabase.from('digital_products').select('slug, updated_at').eq('status', 'active').order('updated_at', { ascending: false }),
  ]);

  for (const app of apps.data ?? []) {
    if (!app.slug) continue;
    entries.push({
      url: `${siteUrl}${catalogAppPath(app.slug)}`,
      lastModified: app.created_at ? new Date(app.created_at) : undefined,
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }
  for (const product of products.data ?? []) {
    if (!product.slug || !isValidProductSlug(product.slug)) continue;
    entries.push({
      url: `${siteUrl}/products/${product.slug}`,
      lastModified: product.updated_at ? new Date(product.updated_at) : undefined,
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }
  return entries;
}
