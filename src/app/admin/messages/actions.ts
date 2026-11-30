'use server';

import type { AdminMutation } from '@/data/admin';
import { getAdminAccess } from '../access';
import { messageBodyLimit, messageSendFailure, messageTitleLimit } from './limits';

export async function sendAdminMessage(fields: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, error: 'Akses Super Admin tidak dapat diverifikasi.' };

  const [recipient, ...extraRecipients] = fields.getAll('recipient');
  if (extraRecipients.length || typeof recipient !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(recipient)) {
    return { ok: false, error: 'Pilih satu penerima pesan.' };
  }

  const rawTitle = fields.get('title');
  const rawBody = fields.get('body');
  const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  const body = typeof rawBody === 'string' ? rawBody.replace(/\r\n?/g, '\n').trim() : '';
  if (!title || title.length > messageTitleLimit || title.includes('\0')) {
    return { ok: false, error: `Isi subjek pesan dengan maksimal ${messageTitleLimit} karakter.` };
  }
  if (!body || body.length > messageBodyLimit || body.includes('\0')) {
    return { ok: false, error: `Isi pesan dengan maksimal ${messageBodyLimit} karakter.` };
  }

  const { data, error } = await access.supabase.rpc('send_inbox_message', {
    target_user_id: recipient,
    message_title: title,
    message_body: body,
  });
  return error || !data ? { ok: false, error: messageSendFailure } : { ok: true };
}
