import type { AdminResult } from '@/data/admin';
import type { Database } from '@/lib/supabase/database.types';
import type { getAdminAccess } from '../access';

type AdminClient = Extract<Awaited<ReturnType<typeof getAdminAccess>>, { ok: true }>['supabase'];
export type Category = Database['public']['Tables']['categories']['Row'];

export async function readCategories(supabase: AdminClient): Promise<AdminResult<Category[]>> {
  const rows: Category[] = [];
  const batchSize = 500;
  for (let offset = 0; ; offset += batchSize) {
    const { data, error, status } = await supabase.from('categories').select('id, name')
      .order('name').order('id').range(offset, offset + batchSize - 1);
    if (offset > 0 && status === 416 && error?.code === 'PGRST103') return { data: rows };
    if (error || !data) return { error: 'Gagal memuat kategori. Muat ulang halaman dan coba lagi.' };
    rows.push(...data);
    if (data.length < batchSize) return { data: rows };
  }
}
