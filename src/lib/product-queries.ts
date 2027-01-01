import { createClient } from '@/lib/supabase/server';
import { isValidProductSlug, type DigitalProduct } from '@/lib/digital-products';

export type ProductSummary = Omit<DigitalProduct, 'description'>;

function normalizedStatus(status: string): DigitalProduct['status'] {
  return status === 'inactive' ? 'inactive' : 'active';
}

function toProduct(row: Omit<DigitalProduct, 'status'> & { status: string }): DigitalProduct {
  return { ...row, status: normalizedStatus(row.status) };
}

export async function listActiveProducts(): Promise<ProductSummary[] | null> {
  const supabase = await createClient({ readOnly: true });
  if (!supabase) return null;
  const { data, error } = await supabase.from('digital_products')
    .select('id, name, slug, price, icon_url, status, created_at, updated_at')
    .eq('status', 'active').order('created_at', { ascending: false });
  return error ? null : data.map((row) => ({ ...row, status: normalizedStatus(row.status) }));
}

export async function getProductBySlug(slug: string): Promise<DigitalProduct | null> {
  if (!isValidProductSlug(slug)) return null;
  const supabase = await createClient({ readOnly: true });
  if (!supabase) return null;
  const { data } = await supabase.from('digital_products')
    .select('id, name, slug, description, price, icon_url, status, created_at, updated_at')
    .eq('slug', slug).eq('status', 'active').maybeSingle();
  return data ? toProduct(data) : null;
}
