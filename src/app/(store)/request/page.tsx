import Link from 'next/link';
import { redirect } from 'next/navigation';
import { RequestMod } from '@/components/catalog/RequestMod';
import { getStoreCopy } from '@/components/catalog/store-copy';
import { getPreferences } from '@/lib/preferences-server';
import { getStoreAccount } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { turnstileSiteKey } from '@/lib/turnstile';
import '../store.css';
import styles from './request.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Request Mod | ZEN MODS' };

export default async function RequestPage() {
  const supabase = await createClient({ readOnly: true });
  const [account, preferences] = await Promise.all([
    getStoreAccount(supabase),
    getPreferences(),
  ]);
  if (account.status === 'guest') redirect('/login');
  const text = getStoreCopy(preferences.language);

  return <main id="main-content" tabIndex={-1} className={styles.page}>
    <Link href="/" className="store-account-back">{preferences.language === 'id' ? 'Kembali ke katalog' : 'Back to catalog'}</Link>
    <h1>{text.request}</h1>
    {account.status === 'unavailable'
      ? <div className="store-empty"><p role="status">{text.planUnavailable}</p><form action="/request" method="get"><button type="submit" className="store-account-back">{text.retry}</button></form></div>
      : <RequestMod preferences={preferences} siteKey={turnstileSiteKey()} standalone />}
  </main>;
}
