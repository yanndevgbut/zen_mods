import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './env';

// Call only from the server, after resolving the object path with the caller's session.
export async function signApkDownload(path: string) {
  const config = getSupabaseConfig();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!config || !key?.startsWith('sb_secret_')) return { unavailable: true as const };
  const supabase = createClient(config.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await supabase.storage.from('apks').createSignedUrl(path, 60, { download: true });
  return { unavailable: false as const, url: data?.signedUrl };
}
