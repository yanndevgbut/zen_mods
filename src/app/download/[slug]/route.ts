import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { resolveAppDownload } from '@/lib/supabase/apk-signing';
import { checkAccountStatus } from '@/lib/supabase/account-status';
import { normalizeDownloadLink } from '@/lib/download-links';
import { parseExpectedPlan, resolveDownloadPlan } from '@/lib/download-plan';
import { getMaintenanceStatus, maintenanceResponse } from '@/lib/maintenance';
import { getPreferences } from '@/lib/preferences-server';

const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };

const copy = {
  id: {
    appNotFound: 'Aplikasi tidak ditemukan.',
    releaseNotFound: 'Versi tidak ditemukan.',
    serviceUnavailable: 'Layanan unduhan belum tersedia.',
    signInRequired: 'Masuk untuk mengunduh.',
    inactiveSession: 'Sesi akun tidak aktif.',
    planDenied: 'Paket akun tidak mengizinkan unduhan ini.',
    downloadUnavailable: 'Unduhan belum tersedia.',
    apkUnavailable: 'File APK tidak tersedia.',
    invalidPlan: 'Paket unduhan tidak valid.',
    planChanged: 'Paket akun berubah. Muat ulang katalog sebelum mengunduh.',
    vipUnavailable: 'Unduhan VIP belum tersedia.',
  },
  en: {
    appNotFound: 'App not found.',
    releaseNotFound: 'Version not found.',
    serviceUnavailable: 'Download service is unavailable.',
    signInRequired: 'Sign in to download.',
    inactiveSession: 'Account session is inactive.',
    planDenied: 'Your plan does not allow this download.',
    downloadUnavailable: 'Download is not available yet.',
    apkUnavailable: 'APK file is unavailable.',
    invalidPlan: 'Invalid download plan.',
    planChanged: 'Your plan changed. Reload the catalog before downloading.',
    vipUnavailable: 'VIP download is not available yet.',
  },
};

type DownloadError = keyof typeof copy.id;

async function errorResponse(error: DownloadError, status: number) {
  const { language } = await getPreferences();
  return new NextResponse(copy[language][error], { status, headers: { ...headers, 'Content-Language': language } });
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const settings = await getMaintenanceStatus();
  if (settings.enabled) return maintenanceResponse(settings, request.method, await getPreferences());
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return errorResponse('appNotFound', 404);
  const query = new URL(request.url).searchParams;
  const expectedPlan = parseExpectedPlan(query.getAll('plan'));
  if (expectedPlan === 'invalid') return errorResponse('invalidPlan', 400);
  const releases = query.getAll('release');
  const releaseId = releases[0] ?? null;
  if (releases.length > 1 || (releaseId !== null && (releaseId.length !== 36 || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(releaseId)))) {
    return errorResponse('releaseNotFound', 404);
  }
  const supabase = await createClient({ readOnly: true });
  if (!supabase) return errorResponse('serviceUnavailable', 503);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return errorResponse('signInRequired', 401);

  const account = await checkAccountStatus(supabase, user.id);
  if (account.status === 'unavailable') return errorResponse('serviceUnavailable', 503);
  if (account.status !== 'active') return errorResponse('inactiveSession', 401);
  const resolved = await resolveAppDownload(slug, user.id, account.sessionId, releaseId);
  if (resolved.unavailable) return errorResponse('serviceUnavailable', 503);
  const { download } = resolved;
  if (!download) return errorResponse(releaseId ? 'releaseNotFound' : 'appNotFound', 404);
  if (!download.allowed) return errorResponse('planDenied', 403);
  // The link's expected plan detects stale UI only; the database still authorizes access.
  const plan = resolveDownloadPlan(expectedPlan, download.plan);
  if (plan === 'unavailable') return errorResponse('serviceUnavailable', 503);
  if (plan === 'changed') return errorResponse('planChanged', 409);
  if (download.target_url) {
    try {
      const url = normalizeDownloadLink(download.target_url, plan);
      if (url) return NextResponse.redirect(url, { status: 303, headers });
    } catch { /* Disabled or invalid legacy destination; only use configured private fallback. */ }
  }
  if (plan === 'VIP') return errorResponse('vipUnavailable', 404);
  if (!download.object_path) return errorResponse('downloadUnavailable', 404);
  const signedUrl = await resolved.signLegacyApk();
  if (!signedUrl) return errorResponse('apkUnavailable', 404);
  return NextResponse.redirect(signedUrl, { status: 303, headers });
}
