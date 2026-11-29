'use server';

import { revalidatePath } from 'next/cache';
import { catalogStatuses, isApkObjectPath, isPlan, mutationFailure, type AdminMutation, type AdminResult, type RequestDecision } from '@/data/admin';
import { normalizeDownloadLink } from '@/lib/download-links';
import type { Database } from '@/lib/supabase/database.types';
import type { AppStatus } from '@/types/app';
import { getAdminAccess } from './access';

type AppInsert = Database['public']['Tables']['apps']['Insert'];
export type AdminDownloadOptions = Pick<Database['public']['Tables']['app_download_links']['Row'], 'free_url' | 'vip_url' | 'use_private_apk'>;
const inaccessible = { ok: false, error: 'Akses Super Admin tidak dapat diverifikasi.' } as const;
const unchanged = { ok: false, error: 'Tidak ada perubahan tersimpan. Data mungkin sudah berubah; muat ulang halaman.' } as const;
const validId = (id: unknown) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

function saved(catalog = false): AdminMutation {
  revalidatePath(catalog ? '/' : '/admin', 'layout');
  return { ok: true };
}

function parseApp(fields: FormData) {
  const text = (key: string) => String(fields.get(key) ?? '').trim();
  const name = text('name');
  const size_mb = Number(text('sizeMb'));
  const highlight = text('highlight');
  const description = text('description');
  const developer = text('developer');
  const category = text('category');
  const version = text('version');
  const kind = text('kind');
  const status = text('status') as AppStatus;
  const access_plan = fields.get('accessPlan');
  const icon = text('icon') || '/admin/mod-placeholder.svg';
  const banner = text('banner') || '/admin/mod-placeholder.svg';
  const features = text('features').split('\n').map((feature) => feature.trim()).filter(Boolean);
  const validAsset = (value: string) => {
    if (value.length > 2048 || /[\\\s\x00-\x1f\x7f]/.test(value)) return false;
    if (/^\/(?!\/)/.test(value)) return true;
    try {
      const url = new URL(value);
      return /^https?:\/\//i.test(value) && !url.username && !url.password;
    } catch { return false; }
  };
  if (!name || name.length > 120 || !developer || developer.length > 120 || !category || category.length > 80 || !version || version.length > 64 || !highlight || highlight.length > 250 || !description || description.length > 5000) return null;
  if (!Number.isFinite(size_mb) || size_mb < 0.01 || size_mb > 99999999.99 || features.length > 20) return null;
  if ((kind !== 'game' && kind !== 'app') || !catalogStatuses.includes(status) || !isPlan(access_plan) || !validAsset(icon) || !validAsset(banner)) return null;
  return { name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan,
    featured: fields.has('featured'), editor: fields.has('editor'), popular: fields.has('popular') } satisfies Omit<AppInsert, 'slug'>;
}

export async function saveAdminApp(id: string | null, fields: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (id !== null && !validId(id)) return unchanged;
  const app = parseApp(fields);
  if (!app) return { ok: false, error: 'Periksa data mod: kolom wajib, akses Free/VIP, ukuran file, maksimal 20 fitur, dan URL aset HTTP(S) atau path lokal.' };
  let freeLink: string | null;
  let vipLink: string | null;
  try { freeLink = normalizeDownloadLink(String(fields.get('freeLink') ?? ''), 'Free'); }
  catch { return { ok: false, error: 'Gunakan URL HTTPS dari domain SFL yang terdaftar di DOWNLOAD_FREE_HOSTS.' }; }
  try { vipLink = normalizeDownloadLink(String(fields.get('vipLink') ?? ''), 'VIP'); }
  catch { return { ok: false, error: 'Link VIP harus berupa URL HTTPS dari MediaFire.' }; }

  const appFields = id === null ? {
    ...app,
    slug: app.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 100).replace(/-$/, '') || 'mod',
  } : app;
  const args = { target_app_id: id, app_fields: appFields, free_link: freeLink, vip_link: vipLink, use_private_apk: fields.has('usePrivateApk') };
  let { data, error } = await access.supabase.rpc('save_catalog_app', args);
  if (id === null && error?.code === '23505' && 'slug' in appFields) {
    ({ data, error } = await access.supabase.rpc('save_catalog_app', { ...args, app_fields: { ...appFields, slug: `${appFields.slug}-${crypto.randomUUID().slice(0, 8)}` } }));
  }
  if (error || (id === null && !data)) return { ok: false, error: mutationFailure };
  return data ? saved(true) : unchanged;
}

export async function readAdminDownloadOptions(id: string): Promise<AdminResult<AdminDownloadOptions>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible.error };
  if (!validId(id)) return { error: unchanged.error };
  const { data, error } = await access.supabase.from('app_download_links').select('free_url, vip_url, use_private_apk').eq('app_id', id).maybeSingle();
  if (error) return { error: 'Gagal memuat opsi unduhan. Tutup formulir dan coba lagi.' };
  return { data: data ?? { free_url: null, vip_url: null, use_private_apk: true } };
}

export async function readAdminApkPath(id: string): Promise<AdminResult<string | null>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible.error };
  if (!validId(id)) return { error: unchanged.error };
  const { data, error } = await access.supabase.from('app_downloads').select('object_path').eq('app_id', id).maybeSingle();
  return error ? { error: 'Gagal memuat path APK. Tutup formulir dan coba lagi.' } : { data: data?.object_path ?? null };
}

export async function saveAdminApkPath(id: string, objectPath: string): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id)) return unchanged;
  if (typeof objectPath !== 'string' || !isApkObjectPath(objectPath)) {
    return { ok: false, error: 'Masukkan path APK relatif, misalnya builds/nama-mod.apk. Gunakan huruf, angka, titik, garis bawah, atau tanda hubung.' };
  }
  const file = await access.supabase.storage.from('apks').info(objectPath);
  if (file.error || !file.data) {
    return { ok: false, error: 'File APK tidak dapat diverifikasi di bucket apks. Periksa path dan pastikan file sudah diunggah.' };
  }
  const { data, error } = await access.supabase.from('app_downloads')
    .upsert({ app_id: id, object_path: objectPath }, { onConflict: 'app_id' }).select('app_id').maybeSingle();
  if (error?.code === '23505') return { ok: false, error: 'Path APK ini sudah digunakan oleh mod lain.' };
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}

export async function cycleAdminApp(id: string, previous: AppStatus): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id) || !catalogStatuses.includes(previous)) return unchanged;
  const status = catalogStatuses[(catalogStatuses.indexOf(previous) + 1) % catalogStatuses.length];
  const { data, error } = await access.supabase.from('apps').update({ status }).eq('id', id).eq('status', previous).select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved(true) : unchanged;
}

export async function deleteAdminApp(id: string): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id)) return unchanged;
  const { data, error } = await access.supabase.from('apps').delete().eq('id', id).select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved(true) : unchanged;
}

export async function reviewAdminRequest(id: string, status: RequestDecision): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id) || (status !== 'approved' && status !== 'rejected')) return unchanged;
  const { data, error } = await access.supabase.from('requests').update({ status }).eq('id', id).eq('status', 'pending').select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}

export async function setAdminUserPlan(id: string, plan: string): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id) || !isPlan(plan)) return unchanged;
  const { data, error } = await access.supabase.rpc('set_user_plan', { target_user_id: id, new_plan: plan });
  if (error) return { ok: false, error: mutationFailure };
  return data === true ? saved(true) : unchanged;
}

export async function renameAdminUser(id: string, name: string): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id) || typeof name !== 'string' || name.trim().length > 100) return unchanged;
  const { data, error } = await access.supabase.from('profiles').update({ display_name: name.trim() || null }).eq('id', id).select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved() : unchanged;
}
