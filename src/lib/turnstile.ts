import 'server-only';

type TurnstileAction = 'google_login' | 'admin_google_login' | 'mod_request';

export function turnstileSiteKey() {
  return process.env.TURNSTILE_SITE_KEY?.trim() || '';
}

export async function verifyTurnstile(token: FormDataEntryValue | null, action: TurnstileAction, hostname: string) {
  const siteKey = turnstileSiteKey();
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!siteKey && !secret && process.env.NODE_ENV === 'development' && hostname === 'localhost') return true;
  const reject = (reason: string) => {
    console.warn('[turnstile] verification failed', { action, reason });
    return false;
  };
  if (!siteKey || !secret) return reject('missing-config');
  if (typeof token !== 'string' || !token || token.length > 2048) return reject('missing-or-malformed-token');

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return reject(`siteverify-http-${response.status}`);
    const result = await response.json();
    if (result?.success !== true) {
      const known = ['missing-input-secret', 'invalid-input-secret', 'missing-input-response', 'invalid-input-response', 'bad-request', 'timeout-or-duplicate', 'internal-error'];
      const codes = result?.['error-codes'];
      return reject(known.find((code) => Array.isArray(codes) && codes.includes(code)) ?? 'siteverify-rejected');
    }
    if (result.hostname !== hostname) return reject('hostname-mismatch');
    if (result.action !== action) return reject('action-mismatch');
    return true;
  } catch {
    return reject('siteverify-unavailable');
  }
}
