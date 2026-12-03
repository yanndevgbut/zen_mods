import { isAuthSessionMissingError } from '@supabase/supabase-js';
import { checkAccountStatus } from './account-status';
import type { createClient } from './server';

export function authOrigin(request: Request) {
  return configuredAuthOrigin(new URL(request.url).origin);
}

export function configuredAuthOrigin(origin: string | null) {
  if (origin === 'http://localhost:3000') return origin;

  const production = new URL(process.env.APP_ORIGIN ?? 'https://zenmods.vercel.app');
  if (production.protocol !== 'https:' || production.href !== `${production.origin}/`) {
    throw new Error('APP_ORIGIN must be an HTTPS origin without a path, query, or fragment.');
  }
  return production.origin;
}

function googleAvatar(value: unknown) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && /^lh\d+\.googleusercontent\.com$/.test(url.hostname) && !url.username && !url.password && !url.port) return url.href;
  } catch { /* Missing or invalid Google photo. */ }
  return null;
}

export async function getStoreAccount(supabase: Awaited<ReturnType<typeof createClient>>, { includeInbox = false } = {}) {
  const unavailable = { status: 'unavailable' } as const;
  const guest = { status: 'guest' } as const;
  if (!supabase) return unavailable;
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) return isAuthSessionMissingError(error) ? guest : unavailable;
    if (!user) return guest;
    const session = await checkAccountStatus(supabase, user.id);
    if (session.status !== 'active') return session.status === 'blocked' ? guest : unavailable;
    const google = user.identities?.find((identity) => identity.provider === 'google')?.identity_data;
    const fallbackName = typeof google?.full_name === 'string' ? google.full_name.trim() : '';
    const [{ data: profile, error: profileError }, unread] = await Promise.all([
      supabase.from('profiles').select('plan, display_name, role').eq('id', user.id).maybeSingle(),
      includeInbox ? supabase.from('inbox_messages').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null) : null,
    ]);
    if (profileError || (profile?.plan !== 'Free' && profile?.plan !== 'VIP')) return unavailable;
    const name = profile.display_name?.trim() || fallbackName || user.email || 'Akun ZEN MODS';
    const avatarUrl = googleAvatar(google?.picture) ?? googleAvatar(google?.avatar_url);
    return { status: 'ready', account: { name, displayName: profile.display_name, email: user.email ?? '', initial: Array.from(name)[0]?.toUpperCase() ?? 'Z', plan: profile.plan, avatarUrl, verifiedAdmin: profile.role === 'Super Admin', unreadCount: unread?.count ?? null } } as const;
  } catch {
    return unavailable;
  }
}
