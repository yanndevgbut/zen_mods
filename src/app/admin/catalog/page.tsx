import { CatalogView } from '@/components/admin/catalog-table';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { readCatalog } from '../queries';

export const metadata = { title: 'Katalog Mod' };

export default async function AdminCatalogPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const result = await readCatalog(access.supabase);
  return result.data ? <CatalogView apps={result.data} /> : <p className="za-form-error" role="alert">{result.error}</p>;
}
