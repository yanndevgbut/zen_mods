'use server';

import { revalidatePath } from 'next/cache';
import { mutationFailure, type AdminMutation, type AdminResult } from '@/data/admin';
import { parseProductInput } from '@/lib/digital-products';
import { getAdminAccess } from '../access';
import { readProducts, type AdminProduct } from './queries';

const inaccessible = 'Akses Super Admin tidak dapat diverifikasi.';
const unchanged = { ok: false, error: 'Produk sudah berubah atau dihapus. Muat ulang halaman dan coba lagi.' } as const;
const validId = (id: unknown) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

function saved(): AdminMutation {
  revalidatePath('/products');
  revalidatePath('/admin/products');
  return { ok: true };
}

export async function readAdminProducts(): Promise<AdminResult<AdminProduct[]>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible };
  return readProducts(access.supabase);
}

export async function saveAdminProduct(product: AdminProduct | null, fields: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: inaccessible };
  if (product !== null && !validId(product.id)) return unchanged;
  const parsed = parseProductInput(fields);
  if ('error' in parsed) return { ok: false, error: parsed.error };

  const table = access.supabase.from('digital_products');
  const request = product === null
    ? table.insert(parsed.input)
    : table.update({ ...parsed.input, updated_at: new Date().toISOString() }).eq('id', product.id)
      .eq('name', product.name).eq('updated_at', product.updated_at);
  const { data, error } = await request.select('id').maybeSingle();
  if (error?.code === '23505') return { ok: false, error: 'Slug sudah dipakai produk lain. Gunakan slug berbeda.' };
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}

export async function deleteAdminProduct(product: AdminProduct): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: inaccessible };
  if (!validId(product.id)) return unchanged;
  const { data, error } = await access.supabase.from('digital_products').delete()
    .eq('id', product.id).select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}
