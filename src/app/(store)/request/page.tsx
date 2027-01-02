import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getPreferences } from '@/lib/preferences-server';
import { defaultOgImage, siteName, siteUrl } from '@/lib/seo';
import { checkAccountStatus } from '@/lib/supabase/account-status';
import { createClient } from '@/lib/supabase/server';
import { turnstileSiteKey } from '@/lib/turnstile';
import { RequestBoard } from './RequestBoard';
import type { RequestRow } from './request-data';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getPreferences();
  const title = language === 'en' ? 'Request a Mod' : 'Request Mod';
  const description = language === 'en'
    ? 'Request the Android app or game mod you want. Sign in with Google, submit the app link and details, then follow the request status.'
    : 'Ajukan request mod aplikasi atau game Android yang kamu butuhkan. Masuk dengan Google, kirim link dan detailnya, lalu pantau status request.';
  const url = `${siteUrl}/request`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${siteName}`,
      description,
      url,
      siteName,
      type: 'website',
      locale: language === 'en' ? 'en_US' : 'id_ID',
      images: [{ url: defaultOgImage, alt: siteName }],
    },
    twitter: { card: 'summary_large_image', title: `${title} | ${siteName}`, description, images: [defaultOgImage] },
  };
}

async function readHistory(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>, userId: string) {
  const requests: RequestRow[] = [];
  const batch = 250;
  for (let offset = 0; offset < 5000; offset += batch) {
    const { data, error } = await supabase.from('requests')
      .select('id, app_name, app_url, mod_details, note, status, created_at')
      .eq('requester_id', userId).order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + batch - 1);
    if (error || !data) return { requests: null, truncated: false };
    requests.push(...data);
    if (data.length < batch) return { requests, truncated: false };
  }
  return { requests, truncated: true };
}

export default async function RequestPage() {
  const [supabase, preferences] = await Promise.all([createClient({ readOnly: true }), getPreferences()]);
  const unavailable = <RequestBoard requests={null} siteKey={turnstileSiteKey()} theme={preferences.theme} canSubmit={false} />;
  if (!supabase) return unavailable;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (!user && (!error || error.name === 'AuthSessionMissingError')) redirect('/login');
  if (error || !user) return unavailable;
  if (user.is_anonymous) redirect('/login');
  const account = await checkAccountStatus(supabase, user.id);
  if (account.status === 'blocked') redirect('/login');
  if (account.status !== 'active') return unavailable;
  const { requests, truncated } = await readHistory(supabase, user.id);
  return <RequestBoard key={user.id} requests={requests} truncated={truncated} siteKey={turnstileSiteKey()} theme={preferences.theme} canSubmit />;
}
