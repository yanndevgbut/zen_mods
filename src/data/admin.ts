import type { Database } from '@/lib/supabase/database.types';
import type { AppItem, Plan } from '@/types/app';

export type AdminRequest = Database['public']['Functions']['list_admin_requests_batch']['Returns'][number];
export type AdminRequestFilter = 'pending' | 'in_progress' | 'all';
export type AdminRequestCursor = { createdAt: string; id: string };
export type AdminRequestBatch = { rows: AdminRequest[]; next: AdminRequestCursor | null };
export type AdminUser = Database['public']['Functions']['list_admin_users']['Returns'][number];
export type RequestDecision = Exclude<AdminRequest['status'], 'pending'>;
export const catalogStatuses = ['Live', 'Review', 'Draft'] as const satisfies readonly AppItem['status'][];
export const plans = ['Free', 'VIP'] as const satisfies readonly Plan[];
export const isPlan = (value: unknown): value is Plan => plans.some((plan) => value === plan);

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
