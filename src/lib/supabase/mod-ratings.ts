import type { createClient } from './server';

export type ModRatingSummary = { average: number | null; count: number; own: number | null };
export type ModRatings = Partial<Record<string, ModRatingSummary>>;

export async function getModRatings(supabase: Awaited<ReturnType<typeof createClient>>, appIds: string[]): Promise<ModRatings> {
  const ratings: ModRatings = {};
  if (!supabase) return ratings;

  // Keep RPC result sets below PostgREST's row limit.
  for (let offset = 0; offset < appIds.length; offset += 500) {
    const ids = appIds.slice(offset, offset + 500);
    const { data, error } = await supabase.rpc('get_mod_ratings', { app_ids: ids });
    if (error || !data) continue;
    for (const id of ids) ratings[id] = { average: null, count: 0, own: null };
    for (const row of data) ratings[row.app_id] = { average: row.average_score, count: row.vote_count, own: row.own_score };
  }
  return ratings;
}
