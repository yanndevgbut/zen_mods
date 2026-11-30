import { AdminAccessMessage, getAdminAccess } from '../access';
import { CategoriesView } from './view';
import { readCategories } from './queries';

export const metadata = { title: 'Kategori' };

export default async function AdminCategoriesPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const result = await readCategories(access.supabase);
  if (!result.data) return <p className="za-form-error" role="alert">{result.error}</p>;
  return <CategoriesView categories={result.data} />;
}
