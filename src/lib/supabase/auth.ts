import type { createClient } from './server';

export function authOrigin(request: Request) {
  const origin = new URL(request.url).origin;
  const production = 'https://zenmods.vercel.app';
  return origin === 'http://localhost:3000' ? origin : production;
}

export function authNext(value: unknown) {
  return value === '/admin' ? '/admin' : '/';
}

export async function getStoreAccount(supabase: Awaited<ReturnType<typeof createClient>>) {
  if (!supabase) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const name = typeof user.user_metadata.full_name === 'string' ? user.user_metadata.full_name : user.email ?? 'Akun ZEN MODS';
  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user.id).maybeSingle();
  return { name, email: user.email ?? '', initial: Array.from(name.trim())[0]?.toUpperCase() ?? 'Z', plan: profile?.plan ?? ('Free' as const) };
}
