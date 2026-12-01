'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { configuredAuthOrigin } from '@/lib/supabase/auth';
import { checkAccountStatus } from '@/lib/supabase/account-status';
import { createBackendClient } from '@/lib/supabase/backend';
import { verifyTurnstile } from '@/lib/turnstile';
import { normalizeRequestLink } from '@/lib/request-link';
import { createClient } from '@/lib/supabase/server';
import { getMaintenanceStatus } from '@/lib/maintenance';

export type ProfileResult = { status: 'idle' | 'error' | 'saved'; message: string };

export async function saveDisplayName(_previous: ProfileResult, fields: FormData): Promise<ProfileResult> {
  if ((await getMaintenanceStatus()).enabled) return { status: 'error', message: 'ZEN MODS sedang dalam pemeliharaan.' };
  const value = fields.get('displayName');
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/u.test(name)) {
    return { status: 'error', message: 'Isi nama tampilan dengan 1–100 karakter.' };
  }

  const supabase = await createClient();
  if (!supabase) return { status: 'error', message: 'Layanan akun belum tersedia.' };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || (await checkAccountStatus(supabase, user.id)).status !== 'active') return { status: 'error', message: 'Sesi belum dapat diverifikasi. Masuk kembali atau coba lagi nanti.' };

  const { data, error } = await supabase.from('profiles').update({ display_name: name }).eq('id', user.id).select('id').maybeSingle();
  if (error || !data) return { status: 'error', message: 'Nama tampilan gagal disimpan. Coba lagi.' };

  revalidatePath('/');
  return { status: 'saved', message: 'Nama tampilan tersimpan.' };
}

export async function submitModRequest(_previous: ProfileResult, fields: FormData): Promise<ProfileResult> {
  if ((await getMaintenanceStatus()).enabled) return { status: 'error', message: 'ZEN MODS sedang dalam pemeliharaan.' };
  const text = (key: string) => {
    const value = fields.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };
  const app_name = text('appName');
  const app_url = normalizeRequestLink(text('appUrl'));
  const mod_details = text('modDetails');
  const note = text('description');
  if (!app_name || app_name.length > 160 || !mod_details || mod_details.length > 1000 || !note || note.length > 2000) {
    return { status: 'error', message: 'Isi nama aplikasi, bagian yang ingin dimodifikasi, dan deskripsi sesuai batas karakter.' };
  }
  if (!app_url) return { status: 'error', message: 'Masukkan link aplikasi yang valid dan diawali https://.' };

  const supabase = await createClient();
  if (!supabase) return { status: 'error', message: 'Layanan request belum tersedia.' };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) return { status: 'error', message: 'Masuk kembali untuk mengirim request.' };

  const account = await checkAccountStatus(supabase, user.id);
  if (account.status !== 'active') return { status: 'error', message: 'Sesi belum dapat diverifikasi. Masuk kembali atau coba lagi nanti.' };

  const origin = (await headers()).get('origin');
  const expectedOrigin = configuredAuthOrigin(origin);
  if (origin !== expectedOrigin || !await verifyTurnstile(fields.get('cf-turnstile-response'), 'mod_request', new URL(expectedOrigin).hostname)) {
    return { status: 'error', message: 'Verifikasi keamanan gagal. Selesaikan tantangan baru lalu coba lagi.' };
  }
  const backend = createBackendClient();
  if (!backend) return { status: 'error', message: 'Layanan request belum tersedia.' };
  const { error } = await backend.rpc('submit_store_request', { caller_id: user.id, caller_session_id: account.sessionId, app_name, app_url, mod_details, note });
  if (error) return { status: 'error', message: 'Request gagal dikirim. Coba lagi.' };
  return { status: 'saved', message: 'Request dikirim dan menunggu tinjauan admin.' };
}

async function inboxAccount() {
  if ((await getMaintenanceStatus()).enabled) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user || (await checkAccountStatus(supabase, user.id)).status !== 'active' ? null : { supabase, id: user.id };
}

export async function loadInbox(page: number) {
  if (!Number.isInteger(page) || page < 1 || page > 10000) return { error: true } as const;
  const account = await inboxAccount();
  if (!account) return { error: true } as const;
  const start = (page - 1) * 25;
  const { data, error } = await account.supabase.from('inbox_messages').select('id, title, sent_at, read_at')
    .eq('recipient_id', account.id).order('sent_at', { ascending: false }).order('id', { ascending: false }).range(start, start + 25);
  if (error || !data) return { error: true } as const;
  return { messages: data.slice(0, 25), hasNext: page < 10000 && data.length > 25 };
}

export async function openInboxMessage(id: string) {
  if (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return null;
  const account = await inboxAccount();
  if (!account) return null;
  const { data, error } = await account.supabase.from('inbox_messages').select('id, title, body, sent_at, read_at')
    .eq('recipient_id', account.id).eq('id', id).maybeSingle();
  if (error || !data) return null;
  if (data.read_at) return data;
  const marked = await account.supabase.rpc('mark_inbox_message_read', { message_id: id });
  if (marked.error || !marked.data) return null;
  revalidatePath('/');
  return { ...data, read_at: marked.data };
}
