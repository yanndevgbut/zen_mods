import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';
import { getSupabaseConfig } from './env';

export function createClient() {
  const config = getSupabaseConfig();
  return config ? createBrowserClient<Database>(config.url, config.key) : null;
}
