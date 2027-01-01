import type { NextRequest } from 'next/server';
import { getMaintenanceStatus, maintenanceResponse } from './lib/maintenance';
import { languageCookie, parsePreferences, themeCookie } from './lib/preferences';
import { updateSession } from './lib/supabase/proxy';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/auth/admin-mfa' || pathname === '/auth/admin-login') {
    return updateSession(request, true);
  }
  const settings = await getMaintenanceStatus();
  if (settings.enabled) return maintenanceResponse(settings, request.method, parsePreferences(request.cookies.get(languageCookie)?.value, request.cookies.get(themeCookie)?.value));
  return updateSession(request);
}

// Callback checks its server-issued OAuth intent before handling maintenance exceptions.
export const config = { matcher: ['/', '/:slug([a-z0-9-]+)', '/apps/:slug([a-z0-9-]+)', '/admin/:path*', '/auth/admin-mfa', '/auth/admin-login', '/auth/google', '/auth/logout', '/login', '/products/:path*', '/request', '/vip', '/vip/:path*', '/download/:path*'] };
