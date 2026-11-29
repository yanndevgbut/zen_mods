import { CatalogView } from '@/components/admin/catalog-table';
import { AdminPagination } from '@/components/admin/shell';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { listHref, parseCatalogStatus, parseListParams, readCatalog, type AdminSearchParams } from '../queries';

export const metadata = { title: 'Katalog Mod' };

export default async function AdminCatalogPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const params = await searchParams;
  const { page, query } = parseListParams(params);
  const status = parseCatalogStatus(params.status);
  const result = await readCatalog(access.supabase, { page, query, status });
  if (!result.data) return <p className="za-form-error" role="alert">{result.error}</p>;

  const href = (value: typeof status) => listHref('/admin/catalog', { q: query, status: value === 'all' ? '' : value });
  return (
    <CatalogView apps={result.data.rows} query={query} status={status} filterLinks={{ all: href('all'), Live: href('Live'), Review: href('Review'), Draft: href('Draft') }}>
      <AdminPagination page={page} hasNext={result.data.hasNext} href={href(status)} />
    </CatalogView>
  );
}
