'use server';

import { revalidatePath } from 'next/cache';
import { checkAccountStatus } from '@/lib/supabase/account-status';
import { createClient } from '@/lib/supabase/server';
import { getMaintenanceStatus } from '@/lib/maintenance';
import { getPreferences } from '@/lib/preferences-server';

const actionCopy = {
  id: {
    maintenance: 'ZEN MODS sedang dalam pemeliharaan.',
    invalidRating: 'Pilih rating 1 sampai 5 bintang.',
    unavailable: 'Layanan rating belum tersedia.',
    signIn: 'Masuk untuk memberi rating.',
    duplicate: 'Anda sudah memberi rating untuk mod ini.',
    failed: 'Rating gagal disimpan. Coba lagi.',
    saved: 'Rating tersimpan.',
  },
  en: {
    maintenance: 'ZEN MODS is undergoing maintenance.',
    invalidRating: 'Choose a rating from 1 to 5 stars.',
    unavailable: 'Ratings are currently unavailable.',
    signIn: 'Sign in to rate.',
    duplicate: 'You already rated this mod.',
    failed: 'Could not save your rating. Try again.',
    saved: 'Rating saved.',
  },
};

export type RatingResult = { status: 'idle' | 'saved' | 'error'; message: string };

export async function saveModRating(appId: string, _previous: RatingResult, fields: FormData): Promise<RatingResult> {
  const copy = actionCopy[(await getPreferences()).language];
  if ((await getMaintenanceStatus()).enabled) return { status: 'error', message: copy.maintenance };
  const score = fields.get('score');
  if (typeof appId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(appId)
    || typeof score !== 'string' || !/^[1-5]$/.test(score)) {
    return { status: 'error', message: copy.invalidRating };
  }

  const supabase = await createClient();
  if (!supabase) return { status: 'error', message: copy.unavailable };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous || (await checkAccountStatus(supabase, user.id)).status !== 'active') return { status: 'error', message: copy.signIn };

  const { error } = await supabase.rpc('rate_mod', { target_app_id: appId, new_score: Number(score) });
  if (error?.code === '23505') {
    revalidatePath('/', 'layout');
    return { status: 'error', message: copy.duplicate };
  }
  if (error) return { status: 'error', message: copy.failed };

  revalidatePath('/', 'layout');
  return { status: 'saved', message: copy.saved };
}
