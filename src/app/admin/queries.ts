import type { AdminRequest, AdminResult, AdminUser } from '@/data/admin';
import { toAppItem } from '@/lib/supabase/catalog';

import type { getAdminAccess } from './access';

type AdminClient = Extract<Awaited<ReturnType<typeof getAdminAccess>>, { ok: true }>['supabase'];
const pageSize = 250;

async function readAll<T>(load: (first: number, last: number) => PromiseLike<{ data: T[] | null; error: unknown }>, message: string): Promise<AdminResult<T[]>> {
  const rows: T[] = [];
  for (let first = 0; ; first += pageSize) {
    const { data, error } = await load(first, first + pageSize - 1);
    if (error || !data) return { error: message };
    rows.push(...data);
    if (data.length < pageSize) return { data: rows };
  }
}

export async function readCatalog(supabase: AdminClient) {
  const result = await readAll((first, last) => supabase.from('apps').select('*')
    .order('created_at', { ascending: false }).order('id').range(first, last), 'Gagal memuat katalog. Muat ulang halaman dan coba lagi.');
  return result.data ? { data: result.data.map(toAppItem) } : { error: result.error };
}

export function readRequests(supabase: AdminClient) {
  return readAll<AdminRequest>((first, last) => supabase.from('requests')
    .select('id, app_name, kind, note, requester_id, status, requester:profiles!requests_requester_id_fkey(display_name)')
    .order('created_at', { ascending: false }).order('id').range(first, last), 'Gagal memuat antrean request. Muat ulang halaman dan coba lagi.');
}

export function readUsers(supabase: AdminClient) {
  return readAll<AdminUser>((first, last) => supabase.from('profiles').select('id, display_name, role, points, plan')
    .order('created_at', { ascending: false }).order('id').range(first, last), 'Gagal memuat profil pengguna. Muat ulang halaman dan coba lagi.');
}

export async function readOverview(supabase: AdminClient) {
  const [all, live, pending, latest] = await Promise.all([
    supabase.from('apps').select('id', { count: 'exact', head: true }),
    supabase.from('apps').select('id', { count: 'exact', head: true }).eq('status', 'Live'),
    supabase.from('requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('apps').select('*').order('created_at', { ascending: false }).order('id').limit(4),
  ]);
  return {
    totalApps: all.error ? null : all.count,
    liveApps: live.error ? null : live.count,
    pendingRequests: pending.error ? null : pending.count,
    latest: (latest.data ?? []).map(toAppItem),
    latestUnavailable: !!latest.error,
  };
}
