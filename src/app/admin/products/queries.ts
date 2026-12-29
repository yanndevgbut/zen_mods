import type { AdminResult } from '@/data/admin';
import type { DigitalProduct } from '@/lib/digital-products';
import type { getAdminAccess } from '../access';

type AdminClient = Extract<Awaited<ReturnType<typeof getAdminAccess>>, { ok: true }>['supabase'];
export type AdminProduct = DigitalProduct;

export async function readProducts(supabase: AdminClient): Promise<AdminResult<AdminProduct[]>> {
  const { data, error } = await supabase.from('digital_products')
    .select('id, name, slug, description, price, icon_url, status, created_at, updated_at')
    .order('created_at', { ascending: false });
  if (error || !data) return { error: 'Gagal memuat produk. Muat ulang halaman dan coba lagi.' };
  return { data: data.map((row) => ({ ...row, status: row.status === 'inactive' ? 'inactive' as const : 'active' as const })) };
}
