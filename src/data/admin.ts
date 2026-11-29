import type { Database } from '@/lib/supabase/database.types';
import type { AppItem } from '@/types/app';

type Tables = Database['public']['Tables'];

export type AdminRequest = Pick<Tables['requests']['Row'], 'id' | 'app_name' | 'kind' | 'note' | 'requester_id' | 'status'> & {
  requester: { display_name: string | null } | null;
};
export type AdminUser = Pick<Tables['profiles']['Row'], 'id' | 'display_name' | 'role' | 'points'>;
export type RequestDecision = Exclude<AdminRequest['status'], 'pending'>;
export const catalogStatuses = ['Live', 'Review', 'Draft'] as const satisfies readonly AppItem['status'][];

export type AdminMutation = { ok: true } | { ok: false; error: string };
export type AdminResult<T> = { data: T; error?: never } | { data?: never; error: string };
export type AdminOverview = {
  latest: AppItem[];
  totalApps: number | null;
  liveApps: number | null;
  pendingRequests: number | null;
  latestUnavailable: boolean;
};

export const mutationFailure = 'Perubahan gagal disimpan. Muat ulang halaman dan coba lagi.';
