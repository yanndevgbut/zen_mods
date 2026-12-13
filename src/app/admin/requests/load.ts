'use server';

import type { AdminRequestBatch, AdminRequestCursor, AdminResult } from '@/data/admin';
import { getAdminAccess } from '../access';
import { parseListParams, parseRequestFilter, readRequests } from '../queries';
import { validId } from '../verify-mutation';

export async function loadAdminRequests(query: string, filter: string, cursor: AdminRequestCursor | null): Promise<AdminResult<AdminRequestBatch>> {
  const access = await getAdminAccess();
  if (!access.ok) return { error: 'Akses Super Admin tidak dapat diverifikasi.' };
  if (cursor !== null && (!cursor || typeof cursor.id !== 'string' || !validId(cursor.id) || typeof cursor.createdAt !== 'string' || cursor.createdAt.length > 40 || !Number.isFinite(Date.parse(cursor.createdAt)))) {
    return { error: 'Posisi antrean tidak valid. Muat ulang halaman.' };
  }
  return readRequests(access.supabase, { query: parseListParams({ q: query }).query, filter: parseRequestFilter(filter), cursor: cursor ?? undefined });
}
