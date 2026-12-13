import { AdminPagination } from '@/components/admin/shell';
import { UpdateAppsView } from '@/components/admin/update-apps';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { listHref, parseListParams, readCatalog, type AdminSearchParams } from '../queries';

export const metadata = { title: 'Update Apps' };

export default async function UpdateAppsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const { page, query } = parseListParams(await searchParams);
  const result = await readCatalog(access.supabase, { page, query, status: 'all' });
  if (!result.data) return <p className="za-form-error" role="alert">{result.error}</p>;

  return (
    <UpdateAppsView apps={result.data.rows.map(({ id, name, developer, version, status, icon }) => ({ id, name, developer, version, status, icon }))} query={query}>
      <AdminPagination page={page} hasNext={result.data.hasNext} href={listHref('/admin/update-apps', { q: query })} />
    </UpdateAppsView>
  );
}
