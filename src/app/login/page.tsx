import type { Metadata } from 'next';
import Link from 'next/link';
import { GoogleLoginForm } from '@/components/GoogleLoginForm';
import { redirect } from 'next/navigation';
import { getPreferences } from '@/lib/preferences-server';
import { getSupabaseConfig } from '@/lib/supabase/env';
import { turnstileSiteKey } from '@/lib/turnstile';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getPreferences();
  const title = language === 'en' ? 'Sign In' : 'Masuk';
  const description = language === 'en'
    ? 'Sign in to ZEN MODS with your Google account to download mods, submit requests, and manage your VIP plan.'
    : 'Masuk ke ZEN MODS dengan akun Google untuk mengunduh mod, mengirim request, dan mengelola paket VIP.';
  return { title, description, robots: { index: false, follow: true } };
}

const copy = {
  id: {
    back: 'Kembali ke katalog',
    heading: 'Masuk ke ZEN MODS',
    instructions: 'Gunakan akun Google untuk masuk.',
    unconfigured: 'Login belum dikonfigurasi.',
    verificationError: 'Verifikasi keamanan gagal. Tunggu verifikasi selesai lalu coba lagi.',
    loginError: 'Login belum berhasil. Coba lagi atau hubungi pengelola.',
  },
  en: {
    back: 'Back to catalog',
    heading: 'Sign in to ZEN MODS',
    instructions: 'Use your Google account to sign in.',
    unconfigured: 'Sign-in is not configured.',
    verificationError: 'Security verification failed. Wait for verification to finish, then try again.',
    loginError: 'Could not sign in. Try again or contact support.',
  },
};

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  if (next === '/admin') redirect('/auth/admin-login');
  const { language, theme } = await getPreferences();
  const text = copy[language];
  const configured = !!getSupabaseConfig();
  const siteKey = turnstileSiteKey();
  return <main id="main-content" className="mx-auto grid max-w-md gap-5 px-4 py-12">
    <Link href="/" className="min-h-11 content-center text-secondary">{text.back}</Link>
    <section className="grid gap-4 rounded-2xl border border-line bg-surface p-6">
      <h1 className="text-xl font-bold">{text.heading}</h1>
      <p className="text-sm text-secondary">{text.instructions}</p>
      {!configured && <p role="status" className="text-sm text-secondary">{text.unconfigured}</p>}
      {configured && error && <p role="alert" className="text-sm text-secondary">{error === 'turnstile' ? text.verificationError : text.loginError}</p>}
      {configured && <GoogleLoginForm siteKey={siteKey} language={language} theme={theme} />}
    </section>
  </main>;
}
