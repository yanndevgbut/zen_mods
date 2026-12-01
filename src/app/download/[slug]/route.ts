import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { resolveAppDownload } from '@/lib/supabase/apk-signing';
import { checkAccountStatus } from '@/lib/supabase/account-status';
import { normalizeDownloadLink } from '@/lib/download-links';
import { getMaintenanceStatus, maintenanceResponse } from '@/lib/maintenance';

const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };

function response(message: string, status: number) {
  return new NextResponse(message, { status, headers });
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const settings = await getMaintenanceStatus();
  if (settings.enabled) return maintenanceResponse(settings, request.method);
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return response('Aplikasi tidak ditemukan.', 404);
  const releases = new URL(request.url).searchParams.getAll('release');
  const releaseId = releases[0] ?? null;
  if (releases.length > 1 || (releaseId !== null && (releaseId.length !== 36 || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(releaseId)))) {
    return response('Versi tidak ditemukan.', 404);
  }
  const supabase = await createClient({ readOnly: true });
  if (!supabase) return response('Layanan unduhan belum tersedia.', 503);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return response('Masuk untuk mengunduh.', 401);

  const account = await checkAccountStatus(supabase, user.id);
  if (account.status === 'unavailable') return response('Layanan unduhan belum tersedia.', 503);
  if (account.status !== 'active') return response('Sesi akun tidak aktif.', 401);
  const resolved = await resolveAppDownload(slug, user.id, account.sessionId, releaseId);
  if (resolved.unavailable) return response('Layanan unduhan belum tersedia.', 503);
  const { download } = resolved;
  if (!download) return response(releaseId ? 'Versi tidak ditemukan.' : 'Aplikasi tidak ditemukan.', 404);
  if (!download.allowed) return response('Paket akun tidak mengizinkan unduhan ini.', 403);
  if (download.target_url) {
    try {
      const url = normalizeDownloadLink(download.target_url, download.plan);
      if (url) return NextResponse.redirect(url, { status: 303, headers });
    } catch { /* Disabled or invalid legacy destination; only use configured private fallback. */ }
  }
  if (!download.object_path) return response('Unduhan belum tersedia.', 404);
  const signedUrl = await resolved.signLegacyApk();
  if (!signedUrl) return response('File APK tidak tersedia.', 404);
  return NextResponse.redirect(signedUrl, { status: 303, headers });
}
