'use server';

import { revalidatePath } from 'next/cache';
import { normalizeRequestLink } from '@/lib/request-link';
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

export async function submitModRequest(_previous: ProfileResult, fields: FormData): Promise<ProfileResult> {
  const text = (key: string) => {
    const value = fields.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };
  const app_name = text('appName');
  const app_url = normalizeRequestLink(text('appUrl'));
  const mod_details = text('modDetails');
  const note = text('description');
  if (!app_name || app_name.length > 160 || !mod_details || mod_details.length > 1000 || !note || note.length > 2000) {
    return { status: 'error', message: 'Isi nama aplikasi, bagian yang ingin dimodifikasi, dan deskripsi sesuai batas karakter.' };
  }
  if (!app_url) return { status: 'error', message: 'Masukkan link aplikasi yang valid dan diawali https://.' };

  const supabase = await createClient();
  if (!supabase) return { status: 'error', message: 'Layanan request belum tersedia.' };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: 'error', message: 'Masuk kembali untuk mengirim request.' };

  const { error } = await supabase.from('requests').insert({ app_name, app_url, mod_details, note, kind: 'mod' });
  if (error) return { status: 'error', message: 'Request gagal dikirim. Coba lagi.' };
  return { status: 'saved', message: 'Request dikirim dan menunggu tinjauan admin.' };
}
