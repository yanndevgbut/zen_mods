import { type NextRequest, NextResponse } from 'next/server';
import { authOrigin } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const origin = authOrigin(request);
  if (request.headers.get('origin') !== origin) return new NextResponse(null, { status: 403 });
  const supabase = await createClient();
  const result = await supabase?.auth.signOut({ scope: 'local' });
  if (result?.error) return new NextResponse('Tidak dapat keluar dari akun. Coba lagi.', { status: 503 });
  return NextResponse.redirect(new URL('/', origin), 303);
}
