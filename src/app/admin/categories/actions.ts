'use server';

import { revalidatePath } from 'next/cache';
import { mutationFailure, type AdminMutation, type AdminResult } from '@/data/admin';
import { getAdminAccess } from '../access';
import { readCategories, type Category } from './queries';

const inaccessible = 'Akses Super Admin tidak dapat diverifikasi.';
const unchanged = { ok: false, error: 'Kategori sudah berubah atau dihapus. Muat ulang halaman dan coba lagi.' } as const;
const validId = (id: unknown) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

function saved(): AdminMutation {
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function readAdminCategories(): Promise<AdminResult<Category[]>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible };
  return readCategories(access.supabase);
}

export async function saveAdminCategory(category: Category | null, rawName: string): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: inaccessible };
  if (category !== null && (!validId(category?.id) || typeof category.name !== 'string')) return unchanged;
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  if (!name || name.length > 80 || [...name].some((char) => char < ' ' || char === '\x7f')) {
    return { ok: false, error: 'Masukkan nama kategori yang terdiri dari 1–80 karakter tanpa karakter kontrol.' };
  }

  const table = access.supabase.from('categories');
  const request = category === null ? table.insert({ name }) : table.update({ name }).eq('id', category.id).eq('name', category.name);
  const { data, error } = await request.select('id').maybeSingle();
  if (error?.code === '23505') return { ok: false, error: 'Nama kategori sudah digunakan.' };
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}

export async function deleteAdminCategory(category: Category): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: inaccessible };
  if (!validId(category?.id) || typeof category.name !== 'string') return unchanged;

  const { data, error } = await access.supabase.from('categories').delete()
    .eq('id', category.id).eq('name', category.name).select('id').maybeSingle();
  if (error?.code === '23503') return { ok: false, error: 'Kategori masih digunakan oleh mod. Pindahkan mod ke kategori lain sebelum menghapusnya.' };
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}
