'use server';

import { revalidatePath } from 'next/cache';
import { catalogStatuses, isPlan, mutationFailure, type AdminMutation, type AdminResult, type RequestDecision } from '@/data/admin';
import type { RequestStatus } from '@/lib/supabase/database.types';
import { normalizeDownloadLink } from '@/lib/download-links';
import { catalogLinkInput } from '@/lib/catalog-link-input';
import { isCatalogAssetUrl, isCatalogIconUrl } from '@/lib/catalog-assets';
import { newCatalogSlug } from '@/lib/catalog-path';
import type { Database } from '@/lib/supabase/database.types';
import type { AppStatus } from '@/types/app';
import { getAdminAccess } from './access';
import { expired, reused, validId, verifyAdminMutation } from './verify-mutation';
import { releaseLabelMaxLength, releaseLabelOptions, releaseVersionMaxLength } from './release-fields';

type AppInsert = Database['public']['Tables']['apps']['Insert'];
type UploaderVisibility = Database['public']['Functions']['get_catalog_uploader_visibility']['Returns'][number];
export type AdminDownloadOptions = { uploader: UploaderVisibility | null } & (
  | ({ releaseManaged: false } & Pick<Database['public']['Tables']['app_download_links']['Row'], 'free_url' | 'vip_url'>)
  | { releaseManaged: true }
);
const inaccessible = { ok: false, error: 'Akses Super Admin tidak dapat diverifikasi.' } as const;
const unchanged = { ok: false, error: 'Tidak ada perubahan tersimpan. Data mungkin sudah berubah; muat ulang halaman.' } as const;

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
  const banner = text('banner');
  const features = text('features').split('\n').map((feature) => feature.trim()).filter(Boolean);
  if (!name || name.length > 120 || !developer || developer.length > 120 || !category || category.length > 80 || !version || version.length > 64 || !highlight || highlight.length > 250 || !description || description.length > 5000) return null;
  if (!Number.isFinite(size_mb) || size_mb < 0.01 || size_mb > 99999999.99 || features.length > 20) return null;
  if ((kind !== 'game' && kind !== 'app') || !catalogStatuses.includes(status) || !isPlan(access_plan) || !isCatalogIconUrl(icon) || (banner && !isCatalogAssetUrl(banner))) return null;
  return { name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan,
    featured: fields.has('featured'), editor: fields.has('editor'), popular: fields.has('popular') } satisfies Omit<AppInsert, 'slug'>;
}

const invalidCategory = { ok: false, error: 'Kategori tidak tersedia. Kembali ke formulir dan pilih kategori lain.' } as const;

type CatalogLinkSnapshot = { free: string | null; vip: string | null };

function parseDownloadLinks(fields: FormData, expected?: CatalogLinkSnapshot) {
  const free = catalogLinkInput(fields, 'freeLink');
  const vip = catalogLinkInput(fields, 'vipLink');
  let freeLink: string | null;
  let vipLink: string | null;
  try { freeLink = free === expected?.free ? free : normalizeDownloadLink(free ?? ''); }
  catch { return { ok: false, error: 'Link Free harus memakai HTTPS dan domain publik.' } as const; }
  try { vipLink = vip === expected?.vip ? vip : normalizeDownloadLink(vip ?? ''); }
  catch { return { ok: false, error: 'Link VIP harus memakai HTTPS dan domain publik.' } as const; }
  return { ok: true, freeLink, vipLink } as const;
}

const invalidApp = { ok: false, error: 'Periksa data mod: kolom wajib, akses Free/VIP, ukuran file, maksimal 20 fitur, dan URL aset HTTP(S) atau path lokal.' } as const;

function parseCatalogSave(fields: FormData, expected?: CatalogLinkSnapshot) {
  const app = parseApp(fields);
  if (!app) return invalidApp;
  return { ...parseDownloadLinks(fields, expected), app };
}

function uploaderVisibilityInput(fields: FormData) {
  const releaseId = fields.get('uploaderReleaseId');
  return {
    uploader_release_id: typeof releaseId === 'string' && validId(releaseId) ? releaseId : null,
    show_uploader: fields.get('showUploader') === 'on',
  };
}

export async function saveAdminApp(id: string, fields: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id)) return unchanged;
  const app = parseApp(fields);
  if (!app) return invalidApp;
  const { data, error } = await access.supabase.rpc('save_catalog_app', {
    target_app_id: id, app_fields: app, free_link: catalogLinkInput(fields, 'freeLink'), vip_link: catalogLinkInput(fields, 'vipLink'), use_private_apk: null,
    ...uploaderVisibilityInput(fields),
  });
  if (error?.code === 'ZC002') return unchanged;
  if (error?.code === '23503') return invalidCategory;
  if (error?.code === 'ZC001') return { ok: false, error: 'Perubahan link unduhan perlu kode authenticator baru. Muat ulang editor dan coba lagi.' };
  if (error) return { ok: false, error: mutationFailure };
  return data ? saved(true) : unchanged;
}

export type AdminCatalogFactor = { id: string; name: string };

export async function readAdminCatalogFactors(): Promise<AdminResult<AdminCatalogFactor[]>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible.error };
  const factors = access.user.factors?.filter(({ factor_type, status }) => factor_type === 'totp' && status === 'verified') ?? [];
  return { data: factors.map(({ id, friendly_name }, index) => ({ id, name: friendly_name || `Authenticator ${index + 1}` })) };
}

export async function saveAdminAppLinks(id: string, fields: FormData, verification: FormData, expected: CatalogLinkSnapshot): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  const validExpected = (value: unknown) => value === null || (typeof value === 'string' && value.length <= 2048);
  if (!validId(id) || !expected || !validExpected(expected.free) || !validExpected(expected.vip)) return unchanged;
  // The RPC checks these original values against the locked row before writing.
  const parsed = parseCatalogSave(fields, expected);
  if (!parsed.ok) return parsed;
  const confirmed = await verifyAdminMutation(access, verification);
  if (!confirmed.ok) return confirmed;
  const { data, error } = await confirmed.backend.rpc('save_catalog_app_links', {
    ...confirmed.actor, target_app_id: id, app_fields: parsed.app,
    free_link: parsed.freeLink, vip_link: parsed.vipLink, expected_free_link: expected.free, expected_vip_link: expected.vip,
    ...uploaderVisibilityInput(fields),
  });
  if (error?.code === 'ZC002') return unchanged;
  if (error?.code === '42501') return inaccessible;
  if (error) return { ok: false, error: mutationFailure };
  if (data === 'expired') return expired;
  if (data === 'reused') return reused;
  if (data === 'invalid_category') return invalidCategory;
  if (data === 'locked' || data === 'stale' || data === 'not_found') return unchanged;
  return data === 'saved' ? saved(true) : { ok: false, error: mutationFailure };
}

const missingUploaderName = { ok: false, error: 'Atur nama tampilan di Profil sebelum menampilkan username pada rilis.' } as const;

function hasUploaderName(value: string | null) {
  return Boolean(value?.trim()) && !/[\p{Cc}\p{Cf}]/u.test(value ?? '');
}

export async function createAdminApp(fields: FormData, verification: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  const parsed = parseCatalogSave(fields);
  if (!parsed.ok) return parsed;
  const showUploader = fields.get('showUploader') === 'on';
  if (showUploader && !hasUploaderName(access.displayName)) return missingUploaderName;
  const confirmed = await verifyAdminMutation(access, verification);
  if (!confirmed.ok) return confirmed;
  const slug = newCatalogSlug(parsed.app.name);

  const result = await confirmed.backend.rpc('create_catalog_app', {
    ...confirmed.actor, app_fields: { ...parsed.app, slug }, free_link: parsed.freeLink, vip_link: parsed.vipLink, show_uploader: showUploader,
  });
  if (result.error) return { ok: false, error: mutationFailure };
  if (result.data === 'expired') return expired;
  if (result.data === 'reused') return reused;
  if (result.data === 'invalid_category') return invalidCategory;
  if (result.data === 'missing_uploader_name') return missingUploaderName;
  return result.data === 'saved' ? saved(true) : { ok: false, error: mutationFailure };
}

export async function publishAdminAppRelease(id: string, fields: FormData, verification: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id)) return unchanged;
  const version = String(fields.get('version') ?? '').trim();
  const icon = String(fields.get('icon') ?? '').trim();
  if (icon && !isCatalogIconUrl(icon)) return { ok: false, error: 'URL ikon harus berupa URL gambar HTTP(S) atau path lokal.' };
  const labelOption = fields.get('label');
  const label = labelOption === 'custom' ? String(fields.get('customLabel') ?? '').trim() : releaseLabelOptions.find((option) => option === labelOption);
  const invalidText = /[\p{Cc}\p{Cf}]/u;
  if (!version || version.length > releaseVersionMaxLength || invalidText.test(version)) return { ok: false, error: 'Versi wajib diisi, maksimal 64 karakter, tanpa karakter kontrol.' };
  if (!label || label.length > releaseLabelMaxLength || invalidText.test(label)) return { ok: false, error: 'Pilih label atau isi label kustom hingga 40 karakter tanpa karakter kontrol.' };
  const links = parseDownloadLinks(fields);
  if (!links.ok) return links;
  if (!links.freeLink || !links.vipLink) return { ok: false, error: 'Link Free dan link VIP wajib diisi untuk setiap rilis.' };
  const showUploader = fields.get('showUploader') === 'on';
  if (showUploader && !hasUploaderName(access.displayName)) return missingUploaderName;
  const confirmed = await verifyAdminMutation(access, verification);
  if (!confirmed.ok) return confirmed;
  const result = await confirmed.backend.rpc('publish_app_release', {
    ...confirmed.actor, target_app_id: id, release_version: version, release_label: label,
    free_link: links.freeLink, vip_link: links.vipLink, show_uploader: showUploader, release_icon: icon || null,
  });
  if (result.error?.code === '42501') return inaccessible;
  if (result.error) return { ok: false, error: mutationFailure };
  if (result.data === 'expired') return expired;
  if (result.data === 'reused') return reused;
  if (result.data === 'not_found') return unchanged;
  if (result.data === 'missing_uploader_name') return missingUploaderName;
  return result.data === 'saved' ? saved(true) : { ok: false, error: mutationFailure };
}

export async function readAdminDownloadOptions(id: string): Promise<AdminResult<AdminDownloadOptions>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible.error };
  if (!validId(id)) return { error: unchanged.error };
  const unavailable = { error: 'Gagal memuat opsi unduhan. Tutup formulir dan coba lagi.' };
  const [state, attribution] = await Promise.all([
    access.supabase.rpc('has_app_release_updates', { target_app_id: id }),
    access.supabase.rpc('get_catalog_uploader_visibility', { target_app_id: id }),
  ]);
  if (state.error || attribution.error || typeof state.data !== 'boolean') return unavailable;
  const uploader = attribution.data?.[0] ?? null;
  if (state.data) return { data: { releaseManaged: true, uploader } };
  const { data, error } = await access.supabase.from('app_download_links').select('free_url, vip_url').eq('app_id', id).maybeSingle();
  if (error) return unavailable;
  return { data: { releaseManaged: false, uploader, ...(data ?? { free_url: null, vip_url: null }) } };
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
  if (!validId(id) || (status !== 'approved' && status !== 'rejected' && status !== 'in_progress')) return unchanged;
  // A pending request goes straight to work; approved only exists as a legacy
  // resting state, so both are accepted as the current status for in_progress.
  const previous: RequestStatus[] = status === 'in_progress' ? ['pending', 'approved'] : ['pending'];
  const { data, error } = await access.supabase.from('requests').update({ status }).eq('id', id).in('status', previous).select('id').maybeSingle();
  if (error) return { ok: false, error: mutationFailure };
  if (!data) return unchanged;
  revalidatePath('/request');
  return saved();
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
