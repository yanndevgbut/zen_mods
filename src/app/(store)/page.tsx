import { Storefront } from '@/components/catalog/Storefront';
import { getStoreAccount } from '@/lib/supabase/auth';
import { toAppItem } from '@/lib/supabase/catalog';
import { createClient } from '@/lib/supabase/server';
import './store.css';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const supabase = await createClient({ readOnly: true });
  const [account, result, categories] = await Promise.all([
    getStoreAccount(supabase, { includeInbox: true }),
    supabase?.from('apps').select('*').eq('status', 'Live').order('created_at', { ascending: false }),
    supabase?.from('categories').select('name').order('name'),
  ]);
  return <Storefront apps={result?.data?.map(toAppItem) ?? []} unavailable={!result || !!result.error} account={account} categoryNames={categories?.data?.map(({ name }) => name) ?? []} />;
}
