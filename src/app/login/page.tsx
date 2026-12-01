import Link from 'next/link';
import { GoogleLoginForm } from '@/components/GoogleLoginForm';
import { redirect } from 'next/navigation';
import { getSupabaseConfig } from '@/lib/supabase/env';
import { turnstileSiteKey } from '@/lib/turnstile';

export const dynamic = 'force-dynamic';

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  if (next === '/admin') redirect('/auth/admin-login');
  const configured = !!getSupabaseConfig();
  const siteKey = turnstileSiteKey();
  return <main id="main-content" className="mx-auto grid max-w-md gap-5 px-4 py-12">
    <Link href="/" className="min-h-11 content-center text-secondary">Kembali ke katalog</Link>
    <section className="grid gap-4 rounded-2xl border border-line bg-surface p-6">
      <h1 className="text-xl font-bold">Masuk ke ZEN MODS</h1>
      <p className="text-sm text-secondary">Gunakan akun Google untuk masuk.</p>
      {!configured && <p role="status" className="text-sm text-secondary">Login belum dikonfigurasi.</p>}
      {configured && error && <p role="alert" className="text-sm text-secondary">{error === 'turnstile' ? 'Verifikasi keamanan gagal. Tunggu verifikasi selesai lalu coba lagi.' : 'Login belum berhasil. Coba lagi atau hubungi pengelola.'}</p>}
      {configured && <GoogleLoginForm siteKey={siteKey} />}
    </section>
  </main>;
}
