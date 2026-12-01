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
  if (!supabase) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || (await checkAccountStatus(supabase, user.id)).status !== 'active') return null;
  const google = user.identities?.find((identity) => identity.provider === 'google')?.identity_data;
  const fallbackName = typeof google?.full_name === 'string' ? google.full_name.trim() : '';
  const [{ data: profile }, unread] = await Promise.all([
    supabase.from('profiles').select('plan, display_name, role').eq('id', user.id).maybeSingle(),
    includeInbox ? supabase.from('inbox_messages').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null) : null,
  ]);
  const name = profile?.display_name?.trim() || fallbackName || user.email || 'Akun ZEN MODS';
  const avatarUrl = googleAvatar(google?.picture) ?? googleAvatar(google?.avatar_url);
  return { name, displayName: profile?.display_name ?? null, email: user.email ?? '', initial: Array.from(name)[0]?.toUpperCase() ?? 'Z', plan: profile?.plan ?? ('Free' as const), avatarUrl, verifiedAdmin: profile?.role === 'Super Admin', unreadCount: unread?.count ?? null };
}
