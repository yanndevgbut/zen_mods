'use server';

import { revalidatePath } from 'next/cache';
import { mutationFailure, type AdminMutation } from '@/data/admin';
import { getAdminAccess } from '../access';

export async function moderateAdminUser(targetId: string, action: string, reasonInput: string, confirmation: string): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: 'Akses Super Admin tidak dapat diverifikasi.' };
  if (typeof targetId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(targetId)) return { ok: false, error: 'Akun tidak ditemukan.' };
  if (targetId.toLowerCase() === access.user.id) return { ok: false, error: 'Akun sendiri dan akun Super Admin tidak dapat dimoderasi.' };
  if (action !== 'ban' && action !== 'unban' && action !== 'delete') return { ok: false, error: 'Tindakan tidak valid.' };
  const reason = typeof reasonInput === 'string' ? reasonInput.trim() : '';
  if (!reason || reason.length > 500 || /\p{Cc}/u.test(reason)) {
    return { ok: false, error: 'Isi alasan internal dengan 1–500 karakter tanpa baris baru.' };
  }
  if (action === 'delete' && confirmation !== 'HAPUS') return { ok: false, error: 'Ketik HAPUS untuk mengonfirmasi.' };

  const { data, error } = await access.supabase.rpc('moderate_auth_user', {
    target_user_id: targetId, moderation_action: action, moderation_reason: reason,
    delete_confirmation: action === 'delete' ? confirmation : null,
  });
  if (error) return { ok: false, error: mutationFailure };
  if (data === 'protected') return { ok: false, error: 'Akun sendiri dan akun Super Admin tidak dapat dimoderasi.' };
  if (data === 'not_found') return { ok: false, error: 'Akun tidak ditemukan. Muat ulang daftar pengguna.' };
  if (data === 'owns_storage') return { ok: false, error: 'Akun masih memiliki file Storage. Alihkan atau hapus file sebelum menghapus akun.' };
  if (data === 'unchanged') return { ok: false, error: 'Status akun sudah berubah. Muat ulang daftar pengguna.' };
  if (data !== 'applied') return { ok: false, error: mutationFailure };
  revalidatePath('/admin', 'layout');
  if (action === 'delete') revalidatePath('/');
  return { ok: true };
}
