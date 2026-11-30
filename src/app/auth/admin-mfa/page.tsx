import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminAccessMessage, getAdminIdentity } from '@/app/admin/access';
import { AdminMfaForm } from './form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Verifikasi Admin', robots: { index: false, follow: false } };

export default async function AdminMfaPage() {
  const access = await getAdminIdentity();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const { data: claims, error: claimsError } = await access.supabase.auth.getClaims();
  if (claimsError || !claims) return <AdminAccessMessage unavailable />;
  if (claims.claims.aal === 'aal2') redirect('/admin');

  const { data, error } = await access.supabase.auth.mfa.listFactors();
  if (error) return <AdminAccessMessage unavailable />;
  const factors = data.totp.map(({ id, friendly_name }, index) => ({ id, name: friendly_name || `Authenticator ${index + 1}` }));
  return <main id="main-content" className="mx-auto grid max-w-md gap-4 px-4 py-12">
    <Link href="/" className="min-h-11 content-center text-secondary">Kembali ke katalog</Link>
    <section className="grid gap-4 rounded-2xl border border-line bg-surface p-6">
      <h1 className="text-xl font-bold">Verifikasi Admin</h1>
      <AdminMfaForm factors={factors} />
    </section>
  </main>;
}
