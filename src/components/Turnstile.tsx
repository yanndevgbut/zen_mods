'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

type Widget = {
  render: (container: HTMLElement, options: Record<string, string | boolean | ((token: string) => void)>) => string;
  remove: (id: string) => void;
};

const getWidget = () => (window as Window & { turnstile?: Widget }).turnstile;

export function Turnstile({ siteKey, action, resetKey = 0, onToken }: { siteKey: string; action: 'google_login' | 'admin_google_login' | 'mod_request'; resetKey?: number; onToken: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!siteKey || !ready || !container.current) return;
    const widget = getWidget();
    const target = container.current;
    if (!widget) {
      target.textContent = 'Verifikasi keamanan tidak dapat dimuat. Muat ulang halaman dan coba lagi.';
      return;
    }
    target.textContent = '';
    let id: string;
    try {
      id = widget.render(target, {
        sitekey: siteKey, action, theme: 'dark', size: target.clientWidth < 300 ? 'compact' : 'flexible',
        appearance: 'always',
        'refresh-expired': 'auto', 'response-field': false,
        callback: (token: string) => { onToken(token); setFailed(false); },
        'expired-callback': () => onToken(''),
        'timeout-callback': () => onToken(''),
        'error-callback': () => { onToken(''); setFailed(true); },
      });
    } catch {
      target.textContent = 'Verifikasi keamanan tidak dapat dimuat. Muat ulang halaman dan coba lagi.';
      return;
    }
    return () => widget.remove(id);
  }, [siteKey, action, ready, resetKey, onToken]);

  if (!siteKey) return null;
  return <>
    <Script id="zen-turnstile" src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} onError={() => setFailed(true)} />
    <div ref={container} />
    {failed && <p role="status">Verifikasi keamanan belum siap. Muat ulang halaman jika masalah berlanjut.</p>}
  </>;
}
