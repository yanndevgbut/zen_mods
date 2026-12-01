'use server';

import { revalidatePath } from 'next/cache';
import { getAdminAccess } from '../access';

export type MaintenanceSaveResult = { ok: true } | { ok: false; message: string };

export async function saveMaintenanceSettings(fields: FormData): Promise<MaintenanceSaveResult> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { ok: false, message: 'Tidak dapat memverifikasi akses admin.' };

  const mode = fields.get('enabled');
  const enabled = mode === 'on' ? true : mode === 'off' ? false : null;
  const readText = (name: string) => {
    const value = fields.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const title = enabled === null ? readText('title') : null;
  const message = enabled === null ? readText('message') : null;
  const eta = enabled === null ? readText('eta') || null : null;
  if (enabled === null && (mode !== null || !title || title.length > 100 || !message || message.length > 1000 || (eta && eta.length > 120))) {
    return { ok: false, message: 'Isi judul (1–100 karakter), pesan (1–1.000), dan perkiraan selesai (maksimal 120).' };
  }

  const { data, error } = await access.supabase.rpc('set_maintenance_settings', {
    maintenance_enabled: enabled,
    maintenance_title: title,
    maintenance_message: message,
    maintenance_eta: eta,
  });
  if (error || !data) return { ok: false, message: 'Pengaturan gagal disimpan. Coba lagi.' };
  revalidatePath('/admin/settings');
  revalidatePath('/');
  return { ok: true };
}
