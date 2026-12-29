import 'server-only';

import { type NextRequest, NextResponse } from 'next/server';
import { getMaintenanceStatus, maintenanceResponse } from './maintenance';
import { authOrigin } from './supabase/auth';
import { createClient } from './supabase/server';
import { verifyTurnstile } from './turnstile';

export const oauthIntentCookie = 'zen_auth_intent';
export const oauthStateCookie = 'zen_auth_state';

export function oauthIntentOptions(origin: string) {
  return { httpOnly: true, secure: origin.startsWith('https:'), sameSite: 'lax', path: '/auth/callback' } as const;
}

export async function startGoogleLogin(request: NextRequest, admin: boolean) {
  const origin = authOrigin(request);
  if (request.headers.get('origin') !== origin) return new NextResponse(null, { status: 403 });
  if (!admin) {
    const settings = await getMaintenanceStatus();
    if (settings.enabled) return maintenanceResponse(settings, request.method);
  }
  const headers = { 'Cache-Control': 'private, no-store' };
  const failure = (error: 'turnstile' | 'oauth' | 'state') => {
    const login = new URL(admin ? '/auth/admin-login' : '/login', origin);
    login.searchParams.set('error', error);
    return NextResponse.redirect(login, { status: 303, headers });
  };
  const form = await request.formData();
  if (!await verifyTurnstile(form.get('cf-turnstile-response'), admin ? 'admin_google_login' : 'google_login', new URL(origin).hostname)) {
    return failure('turnstile');
  }
  // CSRF state: stored in a short-lived HttpOnly cookie and verified at the callback.
  const state = crypto.randomUUID();
  const callback = new URL('/auth/callback', origin);
  callback.searchParams.set('state', state);
  const supabase = await createClient({ adminOAuth: admin });
  const result = await supabase?.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback.href } });
  if (!result?.data.url) return failure('oauth');
  const response = NextResponse.redirect(result.data.url, { status: 303, headers });
  response.cookies.set(oauthStateCookie, `${admin ? 'admin' : 'public'}.${state}`, {
    ...oauthIntentOptions(origin), maxAge: 600,
  });
  response.cookies.set(oauthIntentCookie, admin ? 'admin' : 'public', { ...oauthIntentOptions(origin), maxAge: 600 });
  return response;
}

export function expectedOAuthState(cookieValue: string | undefined, state: string | null, admin: boolean) {
  if (!cookieValue || !state) return false;
  const [intent, ...rest] = cookieValue.split('.');
  return intent === (admin ? 'admin' : 'public') && rest.join('.') === state;
}
