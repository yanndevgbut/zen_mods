'use server';

import { createHmac } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { catalogStatuses, isPlan, mutationFailure, type AdminMutation, type AdminResult, type RequestDecision } from '@/data/admin';
import { normalizeDownloadLink } from '@/lib/download-links';
import { catalogLinkInput } from '@/lib/catalog-link-input';
import { createBackendClient } from '@/lib/supabase/backend';
import type { Database } from '@/lib/supabase/database.types';
import type { AppStatus } from '@/types/app';
import { getAdminAccess } from './access';
import { releaseLabelMaxLength, releaseLabelOptions, releaseVersionMaxLength } from './release-fields';

type AppInsert = Database['public']['Tables']['apps']['Insert'];
export type AdminDownloadOptions =
  | ({ releaseManaged: false } & Pick<Database['public']['Tables']['app_download_links']['Row'], 'free_url' | 'vip_url'>)
  | { releaseManaged: true };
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
  const banner = text('banner');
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
  if ((kind !== 'game' && kind !== 'app') || !catalogStatuses.includes(status) || !isPlan(access_plan) || !validAsset(icon) || (banner && !validAsset(banner))) return null;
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
  try { freeLink = free === expected?.free ? free : normalizeDownloadLink(free ?? '', 'Free'); }
  catch { return { ok: false, error: 'Gunakan URL HTTPS dari domain SFL yang terdaftar di DOWNLOAD_FREE_HOSTS.' } as const; }
  try { vipLink = vip === expected?.vip ? vip : normalizeDownloadLink(vip ?? '', 'VIP'); }
  catch { return { ok: false, error: 'Link VIP harus berupa URL HTTPS dari MediaFire.' } as const; }
  return { ok: true, freeLink, vipLink } as const;
}

const invalidApp = { ok: false, error: 'Periksa data mod: kolom wajib, akses Free/VIP, ukuran file, maksimal 20 fitur, dan URL aset HTTP(S) atau path lokal.' } as const;

function parseCatalogSave(fields: FormData, expected?: CatalogLinkSnapshot) {
  const app = parseApp(fields);
  if (!app) return invalidApp;
  return { ...parseDownloadLinks(fields, expected), app };
}

export async function saveAdminApp(id: string, fields: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id)) return unchanged;
  const app = parseApp(fields);
  if (!app) return invalidApp;
  const { data, error } = await access.supabase.rpc('save_catalog_app', {
    target_app_id: id, app_fields: app, free_link: catalogLinkInput(fields, 'freeLink'), vip_link: catalogLinkInput(fields, 'vipLink'), use_private_apk: null,
  });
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

const expired = { ok: false, error: 'Kode tidak cocok atau sudah kedaluwarsa. Tunggu kode baru lalu coba lagi.' } as const;
const reused = { ok: false, error: 'Kode sudah digunakan untuk penyimpanan. Tunggu kode baru lalu coba lagi.' } as const;

async function verifyCatalogMutation(access: Extract<Awaited<ReturnType<typeof getAdminAccess>>, { ok: true }>, verification: FormData) {
  const code = verification.get('code');
  const factorId = verification.get('factorId');
  if (typeof code !== 'string' || code.length !== 6 || /[^0-9]/.test(code)) return { ok: false, error: 'Masukkan enam digit dari aplikasi authenticator.' } as const;
  if (typeof factorId !== 'string' || !validId(factorId) || !access.user.factors?.some((factor) =>
    factor.id === factorId && factor.factor_type === 'totp' && factor.status === 'verified')) {
    return { ok: false, error: 'Pilih authenticator yang sudah terdaftar.' } as const;
  }

  const backend = createBackendClient();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!backend || !secret) return { ok: false, error: mutationFailure } as const;
  // Keep one replay scope across creation, publication, and link editing.
  const codeTag = createHmac('sha256', secret).update(`catalog-create:v1:${access.user.id}:${code}`).digest('hex');
  const challengeStartedAt = new Date().toISOString();
  const { data, error } = await access.supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error || data?.user?.id !== access.user.id) return expired;
  const { data: verified, error: claimsError } = await access.supabase.auth.getClaims(data.access_token);
  const sessionId = verified?.claims.session_id;
  if (claimsError || verified?.claims.sub !== access.user.id || verified.claims.aal !== 'aal2' || typeof sessionId !== 'string' || !validId(sessionId)) return inaccessible;

  return { ok: true, backend, actor: { actor_id: access.user.id, actor_session_id: sessionId, code_tag: codeTag, challenge_started_at: challengeStartedAt } } as const;
}

export async function saveAdminAppLinks(id: string, fields: FormData, verification: FormData, expected: CatalogLinkSnapshot): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  const validExpected = (value: unknown) => value === null || (typeof value === 'string' && value.length <= 2048);
  if (!validId(id) || !expected || !validExpected(expected.free) || !validExpected(expected.vip)) return unchanged;
  // The RPC checks these original values against the locked row before writing.
  const parsed = parseCatalogSave(fields, expected);
  if (!parsed.ok) return parsed;
  const confirmed = await verifyCatalogMutation(access, verification);
  if (!confirmed.ok) return confirmed;
  const { data, error } = await confirmed.backend.rpc('save_catalog_app_links', {
    ...confirmed.actor, target_app_id: id, app_fields: parsed.app,
    free_link: parsed.freeLink, vip_link: parsed.vipLink, expected_free_link: expected.free, expected_vip_link: expected.vip,
  });
  if (error?.code === '42501') return inaccessible;
  if (error) return { ok: false, error: mutationFailure };
  if (data === 'expired') return expired;
  if (data === 'reused') return reused;
  if (data === 'invalid_category') return invalidCategory;
  if (data === 'locked' || data === 'stale' || data === 'not_found') return unchanged;
  return data === 'saved' ? saved(true) : { ok: false, error: mutationFailure };
}

export async function createAdminApp(fields: FormData, verification: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  const parsed = parseCatalogSave(fields);
  if (!parsed.ok) return parsed;
  const confirmed = await verifyCatalogMutation(access, verification);
  if (!confirmed.ok) return confirmed;
  const slug = parsed.app.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 100).replace(/-$/, '') || 'mod';

  const result = await confirmed.backend.rpc('create_catalog_app', {
    ...confirmed.actor, app_fields: { ...parsed.app, slug }, free_link: parsed.freeLink, vip_link: parsed.vipLink,
  });
  if (result.error) return { ok: false, error: mutationFailure };
  if (result.data === 'expired') return expired;
  if (result.data === 'reused') return reused;
  if (result.data === 'invalid_category') return invalidCategory;
  return result.data === 'saved' ? saved(true) : { ok: false, error: mutationFailure };
}

export async function publishAdminAppRelease(id: string, fields: FormData, verification: FormData): Promise<AdminMutation> {
  const access = await getAdminAccess(false);
  if (!access.ok) return inaccessible;
  if (!validId(id)) return unchanged;
  const version = String(fields.get('version') ?? '').trim();
  const labelOption = fields.get('label');
  const label = labelOption === 'custom' ? String(fields.get('customLabel') ?? '').trim() : releaseLabelOptions.find((option) => option === labelOption);
  const invalidText = /[\p{Cc}\p{Cf}]/u;
  if (!version || version.length > releaseVersionMaxLength || invalidText.test(version)) return { ok: false, error: 'Versi wajib diisi, maksimal 64 karakter, tanpa karakter kontrol.' };
  if (!label || label.length > releaseLabelMaxLength || invalidText.test(label)) return { ok: false, error: 'Pilih label atau isi label kustom hingga 40 karakter tanpa karakter kontrol.' };
  const links = parseDownloadLinks(fields);
  if (!links.ok) return links;
  if (!links.freeLink || !links.vipLink) return { ok: false, error: 'Link Free dan link VIP wajib diisi untuk setiap rilis.' };
  const confirmed = await verifyCatalogMutation(access, verification);
  if (!confirmed.ok) return confirmed;
  const result = await confirmed.backend.rpc('publish_app_release', {
    ...confirmed.actor, target_app_id: id, release_version: version, release_label: label,
    free_link: links.freeLink, vip_link: links.vipLink,
  });
  if (result.error?.code === '42501') return inaccessible;
  if (result.error) return { ok: false, error: mutationFailure };
  if (result.data === 'expired') return expired;
  if (result.data === 'reused') return reused;
  if (result.data === 'not_found') return unchanged;
  return result.data === 'saved' ? saved(true) : { ok: false, error: mutationFailure };
}

export async function readAdminDownloadOptions(id: string): Promise<AdminResult<AdminDownloadOptions>> {
  const access = await getAdminAccess(false);
  if (!access.ok) return { error: inaccessible.error };
  if (!validId(id)) return { error: unchanged.error };
  const unavailable = { error: 'Gagal memuat opsi unduhan. Tutup formulir dan coba lagi.' };
  const state = await access.supabase.rpc('has_app_release_updates', { target_app_id: id });
  if (state.error || typeof state.data !== 'boolean') return unavailable;
  if (state.data) return { data: { releaseManaged: true } };
  const { data, error } = await access.supabase.from('app_download_links').select('free_url, vip_url').eq('app_id', id).maybeSingle();
  if (error) return unavailable;
  return { data: { releaseManaged: false, ...(data ?? { free_url: null, vip_url: null }) } };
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
