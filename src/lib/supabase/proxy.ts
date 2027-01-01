import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import type { Database } from './database.types';
import { getSupabaseConfig } from './env';

// Preserve refreshed cookies and prevent caching across users.
export async function updateSession(request: NextRequest, admin = false) {
  const config = getSupabaseConfig();
  const next = () => {
    const headers = new Headers(request.headers);
    headers.set('x-zen-admin-ui', admin ? '1' : '0');
    return NextResponse.next({ request: { headers } });
  };
  let response = next();
  if (!config) return response;

  const supabase = createServerClient<Database>(config.url, config.key, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        const previousCookies = response.cookies.getAll();
        response = next();
        for (const cookie of previousCookies) response.cookies.set(cookie);
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  await supabase.auth.getClaims();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
