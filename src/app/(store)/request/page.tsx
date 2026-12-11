import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { House, Mail, Search } from 'lucide-react';
import { RequestMod } from '@/components/catalog/RequestMod';
import { AccountAvatar } from '@/components/catalog/AccountAvatar';
import { getStoreAccount } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { turnstileSiteKey } from '@/lib/turnstile';
import { getPreferences } from '@/lib/preferences-server';
import { getStoreCopy } from '@/components/catalog/store-copy';
import '../store.css';

export const dynamic = 'force-dynamic';

export default async function RequestPage() {
  const supabase = await createClient({ readOnly: true });
  const [account, preferences] = await Promise.all([
    getStoreAccount(supabase, { includeInbox: true }),
    getPreferences(),
  ]);
  const text = getStoreCopy(preferences.language);
  if (account.status === 'guest') redirect('/login');
  return <div className="store-shell">
    <header className="store-header"><div className="store-wrap store-topbar">
      <Link href="/" className="store-brand"><span aria-hidden="true"><Image src="/zen.svg" alt="" width={32} height={32} unoptimized /></span> ZEN MODS</Link>
      <div className="store-top-actions">
        {account.status === 'ready' && account.account && <>
          {Boolean(account.account.unreadCount) && <Link href="/" className="store-icon-button store-inbox-trigger" aria-label={account.account.unreadCount ? text.unread(account.account.unreadCount) : text.openInbox}><Mail size={20} aria-hidden /><span className="store-inbox-count" aria-hidden>{Math.min(account.account.unreadCount ?? 0, 99)}{(account.account.unreadCount ?? 0) > 99 ? '+' : ''}</span></Link>}
          <Link href="/" className="store-icon-button" aria-label={text.openProfile}><AccountAvatar account={account.account} /></Link>
        </>}
      </div>
    </div></header>
    <main id="main-content" tabIndex={-1} className="store-wrap store-main store-page-body">
      {account.status === 'unavailable'
        ? <div className="store-empty"><p role="status">{text.planUnavailable}</p><a role="button" className="store-download" href="/request">{text.retry}</a></div>
        : <RequestMod preferences={preferences} siteKey={turnstileSiteKey()} />}
    </main>
    <nav className="store-bottom-nav" aria-label={text.bottomNav}>
      <span className="store-nav-indicator" aria-hidden="true" />
      <Link href="/"><span className="store-nav-icon" aria-hidden="true"><House size={20} /></span>{text.home}</Link>
      <Link href="/"><span className="store-nav-icon" aria-hidden="true"><Search size={20} /></span>{text.search}</Link>
    </nav>
  </div>;
}
