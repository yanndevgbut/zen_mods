import { Storefront } from '@/components/catalog/Storefront';
import { getAppReleases } from '@/lib/supabase/app-releases';
import { getStoreAccount } from '@/lib/supabase/auth';
import { toAppItem } from '@/lib/supabase/catalog';
import { getModRatings } from '@/lib/supabase/mod-ratings';
import { createClient } from '@/lib/supabase/server';
import { turnstileSiteKey } from '@/lib/turnstile';
import { getPreferences } from '@/lib/preferences-server';
import './store.css';

export const dynamic = 'force-dynamic';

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
  return <Storefront preferences={preferences} apps={apps} releases={releases} ratings={ratings} unavailable={!result || !!result.error} account={account.status === 'ready' ? account.account : null} accountUnavailable={account.status === 'unavailable'} turnstileKey={turnstileSiteKey()} categoryNames={categories?.data?.map(({ name }) => name) ?? []} />;
}
