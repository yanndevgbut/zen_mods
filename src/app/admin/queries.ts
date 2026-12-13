import { catalogStatuses, type AdminRequestBatch, type AdminRequestCursor, type AdminRequestFilter, type AdminResult, type AdminUser } from '@/data/admin';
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

export function parseRequestFilter(value: unknown): AdminRequestFilter {
  return value === 'all' || value === 'in_progress' ? value : 'pending';
}

export async function readRequests(supabase: AdminClient, { query, filter, cursor }: { query: string; filter: AdminRequestFilter; cursor?: AdminRequestCursor }): Promise<AdminResult<AdminRequestBatch>> {
  const { data, error } = await supabase.rpc('list_admin_requests_batch', {
    search_term: query,
    status_filter: filter === 'all' ? null : filter,
    before_created_at: cursor?.createdAt ?? null,
    before_id: cursor?.id ?? null,
  });
  if (error || !data) return { error: 'Antrean request gagal dimuat.' };
  const rows = data.slice(0, pageSize);
  const last = rows.at(-1);
  return { data: { rows, next: data.length > pageSize && last ? { createdAt: last.created_at, id: last.id } : null } };
}

export function readUsers(supabase: AdminClient, { page, query }: ReturnType<typeof parseListParams>) {
  return readPage<AdminUser>((first) => supabase.rpc('list_admin_users', { search_term: query, row_offset: first }), page,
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
