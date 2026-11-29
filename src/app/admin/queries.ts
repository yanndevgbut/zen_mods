import { catalogStatuses, type AdminRequest, type AdminResult, type AdminUser } from '@/data/admin';
import { toAppItem } from '@/lib/supabase/catalog';

import type { getAdminAccess } from './access';

type AdminClient = Extract<Awaited<ReturnType<typeof getAdminAccess>>, { ok: true }>['supabase'];
export type AdminSearchParams = Record<string, string | string[] | undefined>;
const pageSize = 25;
const maxPage = 10_000;

export function parseListParams(params: AdminSearchParams) {
  const rawPage = typeof params.page === 'string' && /^\d+$/.test(params.page) ? Number(params.page) : 1;
  return {
    page: Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= maxPage ? rawPage : 1,
    query: typeof params.q === 'string' ? params.q.replace(/\0/g, '').trim().slice(0, 120) : '',
  };
}

export function listHref(path: string, params: Record<string, string>) {
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return search ? `${path}?${search}` : path;
}

export function parseCatalogStatus(value: AdminSearchParams[string]) {
  return catalogStatuses.find((status) => status === value) ?? 'all';
}

// Escape the literal substring as a regex first, then quote it for PostgREST's
// logical-filter grammar. imatch doesn't treat % or _ as wildcards.
function quotedSubstring(query: string) {
  const pattern = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return `"${pattern.replace(/["\\]/g, '\\$&')}"`;
}

async function readPage<T>(
  load: (first: number, last: number) => PromiseLike<{ data: T[] | null; error: { code: string } | null; status: number }>,
  page: number,
  message: string,
): Promise<AdminResult<{ rows: T[]; hasNext: boolean }>> {
  const first = (page - 1) * pageSize;
  const { data, error, status } = await load(first, first + pageSize);
  // A bookmarked page can be past the end after moderation or deletion.
  if (page > 1 && status === 416 && error?.code === 'PGRST103') return { data: { rows: [], hasNext: false } };
  if (error || !data) return { error: message };
  return { data: { rows: data.slice(0, pageSize), hasNext: page < maxPage && data.length > pageSize } };
}

export async function readCatalog(supabase: AdminClient, { page, query, status }: ReturnType<typeof parseListParams> & { status: ReturnType<typeof parseCatalogStatus> }) {
  const request = supabase.from('apps').select('*');
  if (status !== 'all') request.eq('status', status);
  if (query) {
    const pattern = quotedSubstring(query);
    request.or(`name.imatch.${pattern},developer.imatch.${pattern},version.imatch.${pattern},category.imatch.${pattern}`);
  }
  const result = await readPage((first, last) => request.order('created_at', { ascending: false }).order('id').range(first, last), page,
    'Gagal memuat katalog. Muat ulang halaman dan coba lagi.');
  return result.data ? { data: { ...result.data, rows: result.data.rows.map(toAppItem) } } : { error: result.error };
}

export function readRequests(supabase: AdminClient, { page, query, filter }: ReturnType<typeof parseListParams> & { filter: 'pending' | 'all' }) {
  const request = supabase.from('requests')
    .select('id, app_name, kind, note, requester_id, status, requester:profiles!requests_requester_id_fkey(display_name)');
  if (filter === 'pending') request.eq('status', 'pending');
  if (query) request.or(`app_name.imatch.${quotedSubstring(query)}`);
  return readPage<AdminRequest>((first, last) => request.order('created_at', { ascending: false }).order('id').range(first, last), page,
    'Gagal memuat antrean request. Muat ulang halaman dan coba lagi.');
}

export function readUsers(supabase: AdminClient, { page, query }: ReturnType<typeof parseListParams>) {
  const request = supabase.from('profiles').select('id, display_name, role, points, plan');
  if (query) {
    const matchId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query);
    request.or(`display_name.imatch.${quotedSubstring(query)}${matchId ? `,id.eq.${query}` : ''}`);
  }
  return readPage<AdminUser>((first, last) => request.order('created_at', { ascending: false }).order('id').range(first, last), page,
    'Gagal memuat profil pengguna. Muat ulang halaman dan coba lagi.');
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
