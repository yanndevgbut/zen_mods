'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export type ProfileResult = { status: 'idle' | 'error' | 'saved'; message: string };

export async function saveDisplayName(_previous: ProfileResult, fields: FormData): Promise<ProfileResult> {
  const value = fields.get('displayName');
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/u.test(name)) {
    return { status: 'error', message: 'Isi nama tampilan dengan 1–100 karakter.' };
  }

  const supabase = await createClient();
  if (!supabase) return { status: 'error', message: 'Layanan akun belum tersedia.' };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: 'error', message: 'Masuk kembali untuk menyimpan perubahan.' };

  const { data, error } = await supabase.from('profiles').update({ display_name: name }).eq('id', user.id).select('id').maybeSingle();
  if (error || !data) return { status: 'error', message: 'Nama tampilan gagal disimpan. Coba lagi.' };

  revalidatePath('/');
  return { status: 'saved', message: 'Nama tampilan tersimpan.' };
}
