'use server';

import { redirect } from 'next/navigation';
import { getAdminIdentity } from '@/app/admin/access';

type Enrollment = { id: string; qr: string; setupKey: string };
export type MfaState = { error?: string; enrollment?: Enrollment };

export async function startAdminMfa(): Promise<MfaState> {
  const access = await getAdminIdentity(false);
  if (!access.ok) return { error: 'Akses verifikasi admin ditolak.' };
  const mfa = access.supabase.auth.mfa;
  const factors = await mfa.listFactors();
  if (factors.error) return { error: 'Faktor autentikasi belum dapat diperiksa.' };
  if (factors.data.totp.length) return { error: 'Authenticator sudah terdaftar. Muat ulang halaman.' };

  for (const factor of factors.data.all) {
    if (factor.factor_type === 'totp' && factor.status === 'unverified') {
      const { error } = await mfa.unenroll({ factorId: factor.id });
      if (error) return { error: 'Pendaftaran sebelumnya belum dapat dibatalkan.' };
    }
  }

  const { data, error } = await mfa.enroll({ factorType: 'totp', issuer: 'ZEN MODS' });
  const qrPrefix = 'data:image/svg+xml;utf-8,';
  if (error || !data?.totp.qr_code.startsWith(qrPrefix)) {
    return { error: 'Authenticator belum dapat didaftarkan.' };
  }
  const qr = Buffer.from(data.totp.qr_code.slice(qrPrefix.length), 'utf8').toString('base64');
  return { enrollment: { id: data.id, qr: `data:image/svg+xml;base64,${qr}`, setupKey: data.totp.secret } };
}

export async function verifyAdminMfa(_previous: MfaState, fields: FormData): Promise<MfaState> {
  const access = await getAdminIdentity(false);
  if (!access.ok) return { error: 'Akses verifikasi admin ditolak.' };
  const code = fields.get('code');
  const factorId = fields.get('factorId');
  if (typeof code !== 'string' || !/^\d{6}$/.test(code) || typeof factorId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(factorId)) {
    return { error: 'Masukkan enam digit dari aplikasi authenticator.' };
  }
  const mfa = access.supabase.auth.mfa;
  const factors = await mfa.listFactors();
  if (factors.error) return { error: 'Faktor autentikasi belum dapat diperiksa.' };
  const factor = factors.data.all.find((entry) => entry.id === factorId && entry.factor_type === 'totp');
  if (!factor || (factor.status !== 'verified' && factors.data.totp.length)) {
    return { error: 'Pilih authenticator yang sudah terdaftar.' };
  }
  const { error } = await mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: 'Kode tidak cocok atau sudah kedaluwarsa. Tunggu kode baru lalu coba lagi.' };
  redirect('/admin');
}
