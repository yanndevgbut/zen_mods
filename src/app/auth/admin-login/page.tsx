import { GoogleLoginForm } from '@/components/GoogleLoginForm';
import { getSupabaseConfig } from '@/lib/supabase/env';
import { turnstileSiteKey } from '@/lib/turnstile';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Masuk Admin', robots: { index: false, follow: false } };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const configured = !!getSupabaseConfig();
  const message = error === 'access' ? 'Akun ini tidak memiliki role Super Admin.'
    : error === 'turnstile' ? 'Verifikasi keamanan gagal. Tunggu verifikasi selesai lalu coba lagi.'
    : 'Login admin belum berhasil. Coba lagi.';
  return <main id="main-content" className="mx-auto grid max-w-md gap-5 px-4 py-12" lang="id">
    <section className="grid gap-4 rounded-2xl border border-line bg-surface p-6">
      <h1 className="text-xl font-bold">Masuk Admin ZEN MODS</h1>
      <p className="text-sm text-secondary">Gunakan akun Google Super Admin, lalu verifikasi dengan aplikasi autentikator.</p>
      {!configured && <p role="status" className="text-sm text-secondary">Login belum dikonfigurasi.</p>}
      {configured && error && <p role="alert" className="text-sm text-secondary">{message}</p>}
      {configured && <GoogleLoginForm admin siteKey={turnstileSiteKey()} />}
    </section>
  </main>;
}
