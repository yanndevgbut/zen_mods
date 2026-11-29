import type { Database } from '@/lib/supabase/database.types';
import type { AppItem, Plan } from '@/types/app';

type Tables = Database['public']['Tables'];

export type AdminRequest = Pick<Tables['requests']['Row'], 'id' | 'app_name' | 'kind' | 'note' | 'app_url' | 'mod_details' | 'requester_id' | 'status'> & {
  requester: { display_name: string | null } | null;
};
export type AdminUser = Database['public']['Functions']['list_admin_users']['Returns'][number];
export type RequestDecision = Exclude<AdminRequest['status'], 'pending'>;
export const catalogStatuses = ['Live', 'Review', 'Draft'] as const satisfies readonly AppItem['status'][];
export const plans = ['Free', 'VIP'] as const satisfies readonly Plan[];
export const isPlan = (value: unknown): value is Plan => plans.some((plan) => value === plan);
export const apkPathMaxLength = 512;
export const isApkObjectPath = (path: string) => path.length <= apkPathMaxLength
  && /^[A-Za-z0-9_-][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/.test(path)
  && path.toLowerCase().endsWith('.apk');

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
