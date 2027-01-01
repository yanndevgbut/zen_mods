import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from './database.types';
import { getSupabaseConfig } from './env';

export async function createClient({ readOnly = false, adminOAuth = false, deferCookieWrites }: {
  readOnly?: boolean;
  adminOAuth?: boolean;
  deferCookieWrites?: (() => void)[];
} = {}) {
  const config = getSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();

  // Separate PKCE verifiers so a public OAuth code cannot be exchanged as admin recovery.
  // Session cookies must keep their normal names so Proxy and MFA can read them.
  const adminPrefix = 'zen-admin-oauth-';
  const isVerifier = (name: string) => /-code-verifier(?:\.\d+)?$/.test(name);
  const pendingCookies = new Map<string, string>();
  const secureCookies = process.env.NODE_ENV === 'production';
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/' },
    cookies: {
      getAll() {
        const cookies = cookieStore.getAll().flatMap(({ name, value }) => {
          if (name.startsWith(adminPrefix)) {
            return adminOAuth ? [{ name: name.slice(adminPrefix.length), value }] : [];
          }
          return adminOAuth && isVerifier(name) ? [] : [{ name, value }];
        });
        const merged = new Map(cookies.map(({ name, value }) => [name, value]));
        for (const [name, value] of pendingCookies) {
          if (value) merged.set(name, value);
          else merged.delete(name);
        }
        return Array.from(merged, ([name, value]) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        // Server Components pass readOnly: true; session refresh belongs in Proxy.
        if (readOnly) return;
        for (const { name, value, options } of cookiesToSet) {
          if (isVerifier(name)) {
            // PKCE verifiers are verified server-side only; never expose them to client JS.
            cookieStore.set(adminOAuth ? adminPrefix + name : name, value, { ...options, httpOnly: true, secure: secureCookies, path: '/auth/callback' });
          } else if (deferCookieWrites) {
            pendingCookies.set(name, value);
            deferCookieWrites.push(() => { cookieStore.set(name, value, options); });
          } else {
            cookieStore.set(name, value, options);
          }
        }
      },
    },
  });
}
