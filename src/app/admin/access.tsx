import Link from 'next/link';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// Role-only access is for MFA enrollment and verification, not admin data or mutations.
export const getAdminIdentity = cache(async (readOnly = true) => {
  const supabase = await createClient({ readOnly });
  if (!supabase) return { ok: false, unavailable: true } as const;

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (!user) {
    if (authError?.name === 'AuthRetryableFetchError' || (authError?.status ?? 0) >= 500) {
      return { ok: false, unavailable: true } as const;
    }
    redirect('/auth/admin-login');
  }
  if (authError) return { ok: false, unavailable: true } as const;

  const { data: profile, error } = await supabase.from('profiles').select('role, display_name').eq('id', user.id).maybeSingle();
  if (error) return { ok: false, unavailable: true } as const;
  if (profile?.role !== 'Super Admin') return { ok: false, unavailable: false } as const;

  return { ok: true, supabase, user, displayName: profile.display_name, name: profile.display_name || user.email || 'Super Admin' } as const;
});

export const getAdminAccess = cache(async (readOnly = true) => {
  const access = await getAdminIdentity(readOnly);
  if (!access.ok) return access;
  const { data, error } = await access.supabase.auth.getClaims();
  if (error || !data || data.claims.sub !== access.user.id) return { ok: false, unavailable: true } as const;
  if (data.claims.aal !== 'aal2') redirect('/auth/admin-mfa');
  return access;
});

export function AdminAccessMessage({ unavailable }: { unavailable: boolean }) {
  return (
    <main id="main-content" className="za-shell" lang="id">
      <div className="za-content">
        <section className="za-panel za-blank">
          <h1>{unavailable ? 'Admin tidak tersedia' : 'Akses ditolak'}</h1>
          <p className="za-sub">{unavailable ? 'Tidak dapat memverifikasi akses admin saat ini.' : 'Akun ini tidak memiliki role Super Admin.'}</p>
          <Link href="/" className="za-button za-secondary">Kembali ke ZEN MODS</Link>
        </section>
      </div>
    </main>
  );
}
