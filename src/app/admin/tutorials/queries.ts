import type { AdminResult } from '@/data/admin';
import type { VipTutorial } from '@/lib/vip-tutorial';
import type { getAdminAccess } from '../access';

type AdminClient = Extract<Awaited<ReturnType<typeof getAdminAccess>>, { ok: true }>['supabase'];
export type AdminTutorial = VipTutorial;

export async function readTutorials(supabase: AdminClient): Promise<AdminResult<AdminTutorial[]>> {
  const { data, error } = await supabase.from('vip_tutorials')
    .select('id, title, description, video_url, sort_order, is_published, created_at, updated_at')
    .order('sort_order').order('created_at', { ascending: false });
  if (error || !data) return { error: 'Gagal memuat tutorial. Muat ulang halaman dan coba lagi.' };
  return { data };
}
