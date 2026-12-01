import { Storefront } from '@/components/catalog/Storefront';
import { getAppReleases } from '@/lib/supabase/app-releases';
import { getStoreAccount } from '@/lib/supabase/auth';
import { toAppItem } from '@/lib/supabase/catalog';
import { getModRatings } from '@/lib/supabase/mod-ratings';
import { createClient } from '@/lib/supabase/server';
import { turnstileSiteKey } from '@/lib/turnstile';
import './store.css';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const supabase = await createClient({ readOnly: true });
  const [account, result, categories, releases] = await Promise.all([
    getStoreAccount(supabase, { includeInbox: true }),
    supabase?.from('apps').select('*').eq('status', 'Live').order('created_at', { ascending: false }),
    supabase?.from('categories').select('name').order('name'),
    getAppReleases(supabase),
  ]);
  const apps = result?.data?.map(toAppItem) ?? [];
  const ratings = await getModRatings(supabase, apps.map(({ id }) => id));
  return <Storefront apps={apps} releases={releases} ratings={ratings} unavailable={!result || !!result.error} account={account} turnstileKey={turnstileSiteKey()} categoryNames={categories?.data?.map(({ name }) => name) ?? []} />;
}
