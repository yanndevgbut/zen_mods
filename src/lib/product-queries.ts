import { createClient } from '@/lib/supabase/server';
import type { DigitalProduct } from '@/lib/digital-products';

function toProduct(row: Omit<DigitalProduct, 'status'> & { status: string }): DigitalProduct {
  return { ...row, status: row.status === 'inactive' ? 'inactive' : 'active' };
}

export async function listActiveProducts(): Promise<DigitalProduct[] | null> {
  const supabase = await createClient({ readOnly: true });
  if (!supabase) return null;
  const { data, error } = await supabase.from('digital_products')
    .select('id, name, slug, description, price, icon_url, status, created_at, updated_at')
    .eq('status', 'active').order('created_at', { ascending: false });
  return error ? null : data.map(toProduct);
}

export async function getProductBySlug(slug: string): Promise<DigitalProduct | null> {
  const supabase = await createClient({ readOnly: true });
  if (!supabase) return null;
  const { data } = await supabase.from('digital_products')
    .select('id, name, slug, description, price, icon_url, status, created_at, updated_at')
    .eq('slug', slug).eq('status', 'active').maybeSingle();
  return data ? toProduct(data) : null;
}
