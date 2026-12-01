import type { NextRequest } from 'next/server';
import { getMaintenanceStatus, maintenanceResponse } from './lib/maintenance';
import { updateSession } from './lib/supabase/proxy';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/auth/admin-mfa') {
    return updateSession(request);
  }
  const settings = await getMaintenanceStatus();
  if (settings.enabled) return maintenanceResponse(settings, request.method);
  return updateSession(request);
}

// Callback checks its server-issued OAuth intent before handling maintenance exceptions.
export const config = { matcher: ['/', '/admin/:path*', '/auth/admin-mfa', '/auth/google', '/auth/logout', '/login', '/vip', '/download/:path*'] };
