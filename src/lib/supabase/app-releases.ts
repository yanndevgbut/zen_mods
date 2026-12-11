import 'server-only';

import type { AppRelease, AppReleases } from '@/types/app-release';
import type { createClient } from './server';

export async function getAppReleases(supabase: Awaited<ReturnType<typeof createClient>>, appId?: string): Promise<AppReleases | null> {
  if (!supabase) return null;
  const releases: Record<string, AppRelease[]> = {};
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const query = supabase.rpc('list_app_releases');
    if (appId) query.eq('app_id', appId);
    const { data, error } = await query
      .order('published_at', { ascending: false }).order('is_initial').order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error || !data) return null;
    for (const row of data) {
      (releases[row.app_id] ??= []).push({
        id: row.id, version: row.version, label: row.label, publishedAt: row.published_at, initial: row.is_initial,
        uploaderDisplayName: row.uploader_display_name ?? null,
      });
    }
    if (data.length < pageSize) return releases;
  }
}
