import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signApkDownload } from '@/lib/supabase/apk-signing';

const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };

function response(message: string, status: number) {
  return new NextResponse(message, { status, headers });
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return response('Aplikasi tidak ditemukan.', 404);
  const supabase = await createClient({ readOnly: true });
  if (!supabase) return response('Layanan unduhan belum tersedia.', 503);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return response('Masuk untuk mengunduh.', 401);

  const [app, profile] = await Promise.all([
    supabase.from('apps').select('access_plan').eq('slug', slug).eq('status', 'Live').maybeSingle(),
    supabase.from('profiles').select('plan').eq('id', user.id).maybeSingle(),
  ]);
  if (app.error || profile.error) return response('Layanan unduhan belum tersedia.', 503);
  if (!app.data) return response('Aplikasi tidak ditemukan.', 404);
  if (!profile.data || (app.data.access_plan !== 'Free' && profile.data.plan !== 'VIP')) return response('Paket akun tidak mengizinkan unduhan ini.', 403);

  const { data: path, error } = await supabase.rpc('get_download_path', { app_slug: slug });
  if (error) return response('Layanan unduhan belum tersedia.', 503);
  if (!path) return response('File APK belum tersedia atau akses sudah berubah.', 404);
  const signed = await signApkDownload(path);
  if (signed.unavailable) return response('Layanan unduhan belum tersedia.', 503);
  if (!signed.url) return response('File APK tidak tersedia.', 404);
  return NextResponse.redirect(signed.url, { status: 303, headers });
}
