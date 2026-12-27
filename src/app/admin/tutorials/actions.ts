'use server';

import { revalidatePath } from 'next/cache';
import { mutationFailure, type AdminMutation, type AdminResult } from '@/data/admin';
import { parseTutorialInput } from '@/lib/vip-tutorial';
import { getAdminAccess } from '../access';
import { readTutorials, type AdminTutorial } from './queries';

const inaccessible = 'Akses Super Admin tidak dapat diverifikasi.';
const unchanged = { ok: false, error: 'Tutorial sudah berubah atau dihapus. Muat ulang halaman dan coba lagi.' } as const;
const validId = (id: unknown) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

function saved(): AdminMutation {
  revalidatePath('/vip');
  revalidatePath('/admin/tutorials');
  return { ok: true };
}

export async function readAdminTutorials(): Promise<AdminResult<AdminTutorial[]>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible };
  return readTutorials(access.supabase);
}

export async function saveAdminTutorial(tutorial: AdminTutorial | null, fields: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: inaccessible };
  if (tutorial !== null && !validId(tutorial.id)) return unchanged;
  const parsed = parseTutorialInput(fields);
  if ('error' in parsed) return { ok: false, error: parsed.error };

  const table = access.supabase.from('vip_tutorials');
  const request = tutorial === null
    ? table.insert(parsed.input)
    : table.update({ ...parsed.input, updated_at: new Date().toISOString() }).eq('id', tutorial.id)
      .eq('title', tutorial.title).eq('updated_at', tutorial.updated_at);
  const { data, error } = await request.select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}

export async function deleteAdminTutorial(tutorial: AdminTutorial): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: inaccessible };
  if (!validId(tutorial.id)) return unchanged;
  const { data, error } = await access.supabase.from('vip_tutorials').delete()
    .eq('id', tutorial.id).select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}
