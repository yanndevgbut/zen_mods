import { RequestsView } from '@/components/admin/requests-view';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { listHref, parseListParams, parseRequestFilter, readRequests, type AdminSearchParams } from '../queries';

export const metadata = { title: 'Antrean Request' };

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const params = await searchParams;
  const { query } = parseListParams(params);
  const filter = parseRequestFilter(params.filter);
  const result = await readRequests(access.supabase, { query, filter });

  const filterLinks = {
    pending: listHref('/admin/requests', { q: query }),
    all: listHref('/admin/requests', { q: query, filter: 'all' }),
    in_progress: listHref('/admin/requests', { q: query, filter: 'in_progress' }),
  };
  return (
    <RequestsView key={filterLinks[filter]} initial={result} filter={filter} filterLinks={filterLinks} query={query} />
  );
}
