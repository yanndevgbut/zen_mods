import 'server-only';

import { createClient } from '@supabase/supabase-js';
import type { Database, MaintenanceSettings } from './supabase/database.types';
import { getSupabaseConfig } from './supabase/env';
import { defaultPreferences, type Preferences } from './preferences';

export const maintenanceDefaults: MaintenanceSettings = {
  enabled: false,
  title: 'ZEN MODS sedang dalam pemeliharaan',
  message: 'Katalog dan unduhan sementara tidak tersedia. Silakan coba lagi nanti.',
  eta: null,
};

const unavailable: MaintenanceSettings = { ...maintenanceDefaults, enabled: true };

// Read the switch independently of visitor cookies, without caching in Next or at the edge.
export async function getMaintenanceStatus() {
  const config = getSupabaseConfig();
  if (!config) return process.env.NODE_ENV === 'production' ? unavailable : maintenanceDefaults;

  try {
    const client = createClient<Database>(config.url, config.key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    });
    const { data, error } = await client.rpc('get_maintenance_status').abortSignal(AbortSignal.timeout(3000)).single();
    return error || !data ? unavailable : data;
  } catch {
    return unavailable;
  }
}

function escapeHtml(value: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

export function maintenanceResponse(settings: MaintenanceSettings, method = 'GET', { language, theme }: Preferences = defaultPreferences) {
  const english = language === 'en';
  const title = escapeHtml(english && settings.title === maintenanceDefaults.title ? 'ZEN MODS is under maintenance' : settings.title);
  const message = escapeHtml(english && settings.message === maintenanceDefaults.message ? 'The catalog and downloads are temporarily unavailable. Try again later.' : settings.message);
  const eta = settings.eta ? `<p class="eta">${english ? 'Estimated completion' : 'Perkiraan selesai'}: ${escapeHtml(settings.eta)}</p>` : '';
  const html = `<!doctype html>
<html lang="${language}" data-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>html{color-scheme:dark}body{margin:0;padding:1.25rem;min-height:100svh;box-sizing:border-box;display:grid;place-items:center;background:#101317;color:#f2f5f8;font:1rem/1.55 system-ui,sans-serif}main{max-width:36rem;width:100%;box-sizing:border-box;padding:clamp(1.5rem,6vw,3rem);border:1px solid #343d49;border-radius:1rem;background:#171d24;overflow-wrap:anywhere}h1{margin:0;line-height:1.2;font-size:clamp(1.7rem,4vw,2.35rem)}p{margin:1rem 0 0;color:#cbd4df;white-space:pre-wrap}.eta{font-weight:600}html[data-theme=light]{color-scheme:light}html[data-theme=light] body{background:#f2f5fa;color:#152030}html[data-theme=light] main{background:#fff;border-color:#ccd6e5}html[data-theme=light] p{color:#40516a}</style>
</head><body><main><h1>${title}</h1><p>${message}</p>${eta}</main></body></html>`;
  return new Response(method === 'HEAD' ? null : html, {
    status: 503,
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
    },
  });
}
