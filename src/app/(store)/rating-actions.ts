'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export type RatingResult = { status: 'idle' | 'saved' | 'error'; message: string };

export async function saveModRating(appId: string, _previous: RatingResult, fields: FormData): Promise<RatingResult> {
  const score = fields.get('score');
  if (typeof appId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(appId)
    || typeof score !== 'string' || !/^[1-5]$/.test(score)) {
    return { status: 'error', message: 'Pilih rating 1 sampai 5 bintang.' };
  }

  const supabase = await createClient();
  if (!supabase) return { status: 'error', message: 'Layanan rating belum tersedia.' };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) return { status: 'error', message: 'Masuk untuk memberi rating.' };

  const { error } = await supabase.rpc('rate_mod', { target_app_id: appId, new_score: Number(score) });
  if (error?.code === '23505') {
    revalidatePath('/');
    return { status: 'error', message: 'Anda sudah memberi rating untuk mod ini.' };
  }
  if (error) return { status: 'error', message: 'Rating gagal disimpan. Coba lagi.' };

  revalidatePath('/');
  return { status: 'saved', message: 'Rating tersimpan.' };
}
