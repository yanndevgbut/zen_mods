import type { NextRequest } from 'next/server';
import { startGoogleLogin } from '@/lib/admin-oauth';

export function POST(request: NextRequest) {
  return startGoogleLogin(request, false);
}
