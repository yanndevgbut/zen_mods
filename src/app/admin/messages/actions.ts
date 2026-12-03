'use server';

import type { AdminMutation, AdminResult } from '@/data/admin';
import { getAdminAccess } from '../access';
import { expired, reused, validId, verifyAdminMutation } from '../verify-mutation';
import { messageBodyLimit, messageSendFailure, messageTitleLimit } from './limits';

const inaccessible = { ok: false, error: 'Akses Super Admin tidak dapat diverifikasi.' } as const;

type BroadcastResult = { ok: true; count: number } | Extract<AdminMutation, { ok: false }>;

function readMessage(fields: FormData) {
  const rawTitle = fields.get('title');
  const rawBody = fields.get('body');
  const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  const body = typeof rawBody === 'string' ? rawBody.replace(/\r\n?/g, '\n').trim() : '';
  if (!title || title.length > messageTitleLimit || title.includes('\0')) {
    return { ok: false, error: `Isi subjek pesan dengan maksimal ${messageTitleLimit} karakter.` } as const;
  }
  if (!body || body.length > messageBodyLimit || body.includes('\0')) {
    return { ok: false, error: `Isi pesan dengan maksimal ${messageBodyLimit} karakter.` } as const;
  }
  return { ok: true, title, body } as const;
}

export async function sendAdminMessage(fields: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  const [recipient, ...extraRecipients] = fields.getAll('recipient');
  if (extraRecipients.length || typeof recipient !== 'string' || !validId(recipient)) {
    return { ok: false, error: 'Pilih satu penerima pesan.' };
  }
  const message = readMessage(fields);
  if (!message.ok) return message;
  const { data, error } = await access.supabase.rpc('send_inbox_message', {
    target_user_id: recipient, message_title: message.title, message_body: message.body,
  });
  return error || !data ? { ok: false, error: messageSendFailure } : { ok: true };
}

export async function countAdminBroadcastRecipients(): Promise<AdminResult<number>> {
  const access = await getAdminAccess();
  if (!access.ok) return { error: inaccessible.error };
  const { data, error } = await access.supabase.rpc('count_inbox_broadcast_recipients');
  return error || data === null ? { error: 'Jumlah penerima belum bisa dihitung.' } : { data };
}

export async function sendAdminBroadcast(requestId: string, fields: FormData, verification: FormData): Promise<BroadcastResult> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(requestId)) return { ok: false, error: 'ID pengiriman tidak valid.' };
  const message = readMessage(fields);
  if (!message.ok) return message;
  const confirmed = await verifyAdminMutation(access, verification);
  if (!confirmed.ok) return confirmed;
  const { data, error } = await confirmed.backend.rpc('send_inbox_broadcast', {
    ...confirmed.actor, request_id: requestId, message_title: message.title, message_body: message.body,
  });
  if (error?.code === '42501') return inaccessible;
  const receipt = data?.[0];
  if (error || !receipt) return { ok: false, error: messageSendFailure };
  if (receipt.status === 'expired') return expired;
  if (receipt.status === 'reused') return reused;
  if (receipt.status === 'conflict') return { ok: false, error: 'ID pengiriman sudah dipakai untuk pesan lain.' };
  return receipt.status === 'sent' ? { ok: true, count: receipt.recipient_count } : { ok: false, error: messageSendFailure };
}
