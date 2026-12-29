import { type NextRequest, NextResponse } from 'next/server';
import { oauthIntentCookie, oauthIntentOptions, oauthStateCookie, expectedOAuthState } from '@/lib/admin-oauth';
import { getMaintenanceStatus, maintenanceResponse } from '@/lib/maintenance';
import { getPreferences } from '@/lib/preferences-server';
import { checkAccountStatus } from '@/lib/supabase/account-status';
import { authOrigin } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const origin = authOrigin(request);
  const intent = request.cookies.get(oauthIntentCookie)?.value;
  const admin = intent === 'admin';
  if (!admin) {
    const settings = await getMaintenanceStatus();
    if (settings.enabled) return maintenanceResponse(settings, request.method, await getPreferences());
  }
  const redirect = (location: URL) => {
    const response = NextResponse.redirect(location, { headers: { 'Cache-Control': 'private, no-store' } });
    response.cookies.set(oauthIntentCookie, '', { ...oauthIntentOptions(origin), maxAge: 0 });
    response.cookies.set(oauthStateCookie, '', { ...oauthIntentOptions(origin), maxAge: 0 });
    return response;
  };
  const login = new URL(admin ? '/auth/admin-login' : '/login', origin);
  login.searchParams.set('error', 'callback');
  const state = request.nextUrl.searchParams.get('state');
  if ((intent !== 'public' && !admin) || !expectedOAuthState(request.cookies.get(oauthStateCookie)?.value, state, admin)) {
    return redirect(login);
  }
  const code = request.nextUrl.searchParams.get('code');
  if (!code) return redirect(login);

  // Do not issue app session cookies on the recovery route until the role is verified.
  const writes: (() => void)[] = [];
  const supabase = await createClient({ adminOAuth: admin, deferCookieWrites: admin ? writes : undefined });
  if (!supabase) return redirect(login);
  const result = await supabase.auth.exchangeCodeForSession(code);
  if (result.error || !result.data.user || !result.data.session) return redirect(login);
  if ((await checkAccountStatus(supabase, result.data.user.id)).status !== 'active') {
    await supabase.auth.signOut({ scope: 'local' });
    return redirect(login);
  }
  if (!admin) return redirect(new URL('/', origin));

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', result.data.user.id).maybeSingle();
  if (profile?.role !== 'Super Admin') {
    await supabase.auth.signOut({ scope: 'local' });
    login.searchParams.set('error', 'access');
    return redirect(login);
  }
  for (const write of writes) write();
  return redirect(new URL('/auth/admin-mfa', origin));
}
