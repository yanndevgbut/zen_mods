import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

type AccountStatus = { status: 'active'; sessionId: string } | { status: 'blocked' } | { status: 'unavailable' };

// Pair with auth.getUser(); the RPC checks the current JWT subject and live Auth session.
export async function checkAccountStatus(supabase: SupabaseClient<Database>, userId: string): Promise<AccountStatus> {
  try {
    const { data, error } = await supabase.rpc('get_active_account_session', { expected_user_id: userId });
    if (error) return { status: 'unavailable' };
    return data ? { status: 'active', sessionId: data } : { status: 'blocked' };
  } catch {
    return { status: 'unavailable' };
  }
}
