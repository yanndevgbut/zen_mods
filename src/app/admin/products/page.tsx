import { AdminAccessMessage, getAdminAccess } from '../access';
import { ProductsView } from './view';
import { readProducts } from './queries';

export const metadata = { title: 'Produk Digital' };

export default async function AdminProductsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const result = await readProducts(access.supabase);
  if (!result.data) return <p className="za-form-error" role="alert">{result.error}</p>;
  return <ProductsView products={result.data} />;
}
