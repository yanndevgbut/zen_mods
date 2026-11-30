import { type NextRequest, NextResponse } from 'next/server';
import { authNext, authOrigin } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { verifyTurnstile } from '@/lib/turnstile';

export async function POST(request: NextRequest) {
  const origin = authOrigin(request);
  if (request.headers.get('origin') !== origin) return new NextResponse(null, { status: 403 });
  const form = await request.formData();
  const next = authNext(form.get('next'));
  if (!await verifyTurnstile(form.get('cf-turnstile-response'), 'google_login', new URL(origin).hostname)) {
    const login = new URL('/login', origin);
    login.searchParams.set('error', 'turnstile');
    login.searchParams.set('next', next);
    return NextResponse.redirect(login, 303);
  }
  const callback = new URL('/auth/callback', origin);
  const supabase = await createClient();
  const result = await supabase?.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback.href } });
  if (result?.data.url) {
    const response = NextResponse.redirect(result.data.url, 303);
    response.cookies.set('zen_auth_next', next, { httpOnly: true, secure: origin.startsWith('https:'), sameSite: 'lax', path: '/auth/callback', maxAge: 600 });
    return response;
  }
  const login = new URL('/login', origin);
  login.searchParams.set('error', 'oauth');
  login.searchParams.set('next', next);
  return NextResponse.redirect(login, 303);
}
