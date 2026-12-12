import type { Database, RequestStatus } from '@/lib/supabase/database.types';

export type RequestRow = Pick<Database['public']['Tables']['requests']['Row'], 'id' | 'app_name' | 'app_url' | 'mod_details' | 'note' | 'status' | 'created_at'>;
export type RequestFilter = RequestStatus | 'all';
export const statusLabels = { all: 'Semua', pending: 'Menunggu', approved: 'Disetujui', in_progress: 'Dikerjakan', rejected: 'Ditolak' } satisfies Record<RequestFilter, string>;
export const requestFilters = Object.keys(statusLabels) as RequestFilter[];
export const modOptions = ['Premium Unlock', 'Hapus Iklan', 'Unlimited Koin/Gems', 'Mod Menu', 'Lainnya'] as const;
export type ModOption = typeof modOptions[number];
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });
export const requestDate = (date: string) => dateFormat.format(new Date(date));
