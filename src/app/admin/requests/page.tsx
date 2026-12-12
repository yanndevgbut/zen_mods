import { RequestsView } from '@/components/admin/management';
import { AdminPagination } from '@/components/admin/shell';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { listHref, parseListParams, readRequests, type AdminSearchParams } from '../queries';

export const metadata = { title: 'Antrean Request' };

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const params = await searchParams;
  const { page, query } = parseListParams(params);
  const filter = params.filter === 'all' || params.filter === 'in_progress' ? params.filter : 'pending';
  const result = await readRequests(access.supabase, { page, query, filter });
  if (!result.data) return <p className="za-form-error" role="alert">{result.error}</p>;

  const filterLinks = {
    pending: listHref('/admin/requests', { q: query }),
    all: listHref('/admin/requests', { q: query, filter: 'all' }),
    in_progress: listHref('/admin/requests', { q: query, filter: 'in_progress' }),
  };
  return (
    <RequestsView requests={result.data.rows} filter={filter} filterLinks={filterLinks} query={query}>
      <AdminPagination page={page} hasNext={result.data.hasNext} href={filterLinks[filter]} />
    </RequestsView>
  );
}
