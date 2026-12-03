import 'server-only';
import { createHmac } from 'node:crypto';
import { createBackendClient } from '@/lib/supabase/backend';
import { mutationFailure } from '@/data/admin';
import type { getAdminAccess } from './access';

export const expired = { ok: false, error: 'Kode tidak cocok atau sudah kedaluwarsa. Tunggu kode baru lalu coba lagi.' } as const;
export const reused = { ok: false, error: 'Kode sudah digunakan. Tunggu kode baru lalu coba lagi.' } as const;
export const validId = (id: unknown) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

export async function verifyAdminMutation(access: Extract<Awaited<ReturnType<typeof getAdminAccess>>, { ok: true }>, verification: FormData) {
  const code = verification.get('code');
  const factorId = verification.get('factorId');
  if (typeof code !== 'string' || code.length !== 6 || /[^0-9]/.test(code)) return { ok: false, error: 'Masukkan enam digit dari aplikasi authenticator.' } as const;
  if (typeof factorId !== 'string' || !validId(factorId) || !access.user.factors?.some((factor) =>
    factor.id === factorId && factor.factor_type === 'totp' && factor.status === 'verified')) {
    return { ok: false, error: 'Pilih authenticator yang sudah terdaftar.' } as const;
  }

  const backend = createBackendClient();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!backend || !secret) return { ok: false, error: mutationFailure } as const;
  // Preserve the existing replay namespace across every fresh-MFA mutation.
  const codeTag = createHmac('sha256', secret).update(`catalog-create:v1:${access.user.id}:${code}`).digest('hex');
  const challengeStartedAt = new Date().toISOString();
  const { data, error } = await access.supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error || data?.user?.id !== access.user.id) return expired;
  const { data: verified, error: claimsError } = await access.supabase.auth.getClaims(data.access_token);
  const sessionId = verified?.claims.session_id;
  if (claimsError || verified?.claims.sub !== access.user.id || verified.claims.aal !== 'aal2' || typeof sessionId !== 'string' || !validId(sessionId)) {
    return { ok: false, error: 'Akses Super Admin tidak dapat diverifikasi.' } as const;
  }

  return { ok: true, backend, actor: { actor_id: access.user.id, actor_session_id: sessionId, code_tag: codeTag, challenge_started_at: challengeStartedAt } } as const;
}
