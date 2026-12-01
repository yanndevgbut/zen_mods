import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Crown, Download } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getStoreAccount } from '@/lib/supabase/auth';
import { getAppReleases } from '@/lib/supabase/app-releases';
import { VersionDownload } from '@/components/catalog/VersionDownload';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dashboard VIP', robots: { index: false, follow: false } };

export default async function VipPage() {
  const supabase = await createClient({ readOnly: true });
  if (!supabase) redirect('/');
  const account = await getStoreAccount(supabase);
  if (account?.plan !== 'VIP') redirect('/');
  const [{ data: apps, error }, releases] = await Promise.all([
    supabase.from('apps').select('id, slug, name, developer, version, size_mb').eq('status', 'Live').eq('access_plan', 'VIP').order('created_at', { ascending: false }),
    getAppReleases(supabase),
  ]);

  return <main id="main-content" className="mx-auto grid max-w-4xl gap-7 px-4 py-8">
    <Link href="/" className="min-h-11 content-center text-secondary">Kembali ke katalog</Link>
    <header className="grid gap-3 rounded-2xl border border-line bg-surface p-5">
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand px-3 py-1 text-sm text-[var(--accent-text)]"><Crown size={17} aria-hidden /> Paket VIP aktif</span>
      <h1 className="text-2xl font-extrabold">Dashboard VIP</h1>
      <p className="text-secondary [overflow-wrap:anywhere]">Aplikasi khusus VIP untuk akun {account.name}.</p>
    </header>
    <section className="grid gap-3" aria-labelledby="vip-apps">
      <h2 id="vip-apps" className="text-lg font-bold">Aplikasi khusus VIP</h2>
      {error ? <p role="status" className="text-secondary">Katalog VIP belum dapat dimuat.</p> : !apps?.length ? <p className="text-secondary">Belum ada aplikasi VIP yang diterbitkan.</p> :
        <ul className="grid gap-3">{apps.map((app) => <li key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4">
          <div className="min-w-0 [overflow-wrap:anywhere]"><h3 className="font-bold">{app.name}</h3><p className="text-sm text-secondary">{app.developer} · {app.version} · {app.size_mb} MB</p></div>
          <VersionDownload slug={app.slug} name={app.name} releases={releases?.[app.id]} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-canvas"><Download size={16} aria-hidden /> Unduh APK</VersionDownload>
        </li>)}</ul>}
    </section>
  </main>;
}
