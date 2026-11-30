import { type NextRequest, NextResponse } from 'next/server';
import { authNext, authOrigin } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const origin = authOrigin(request);
  const pendingLogin = request.cookies.get('zen_auth_next')?.value;
  const next = authNext(pendingLogin);
  const redirect = (location: URL) => {
    const response = NextResponse.redirect(location);
    response.cookies.set('zen_auth_next', '', { httpOnly: true, secure: origin.startsWith('https:'), sameSite: 'lax', path: '/auth/callback', maxAge: 0 });
    return response;
  };
  const code = request.nextUrl.searchParams.get('code');
  if (code && (pendingLogin === '/' || pendingLogin === '/admin')) {
    const supabase = await createClient();
    const result = await supabase?.auth.exchangeCodeForSession(code);
    if (result && !result.error) return redirect(new URL(next, origin));
  }
  const login = new URL('/login', origin);
  login.searchParams.set('error', 'callback');
  login.searchParams.set('next', next);
  return redirect(login);
}
