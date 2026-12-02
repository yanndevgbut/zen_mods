'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import type { Language, Theme } from '@/lib/preferences';

const copy = {
  id: { unavailable: 'Verifikasi keamanan tidak dapat dimuat. Muat ulang halaman dan coba lagi.', waiting: 'Verifikasi keamanan belum siap. Muat ulang halaman jika masalah berlanjut.' },
  en: { unavailable: 'Could not load the security check. Reload the page and try again.', waiting: 'The security check is not ready. Reload the page if the problem persists.' },
};

type Widget = {
  render: (container: HTMLElement, options: Record<string, string | boolean | ((token: string) => void)>) => string;
  remove: (id: string) => void;
};

const getWidget = () => (window as Window & { turnstile?: Widget }).turnstile;

export function Turnstile({ siteKey, action, resetKey = 0, onToken, language = 'id', theme = 'dark' }: { siteKey: string; action: 'google_login' | 'admin_google_login' | 'mod_request'; resetKey?: number; onToken: (token: string) => void; language?: Language; theme?: Theme }) {
  const text = copy[language];
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!siteKey || !ready || !container.current) return;
    const widget = getWidget();
    const target = container.current;
    if (!widget) {
      target.textContent = text.unavailable;
      return;
    }
    target.textContent = '';
    let id: string;
    try {
      id = widget.render(target, {
        sitekey: siteKey, action, theme, language, size: target.clientWidth < 300 ? 'compact' : 'flexible',
        appearance: 'always',
        'refresh-expired': 'auto', 'response-field': false,
        callback: (token: string) => { onToken(token); setFailed(false); },
        'expired-callback': () => onToken(''),
        'timeout-callback': () => onToken(''),
        'error-callback': () => { onToken(''); setFailed(true); },
      });
    } catch {
      target.textContent = text.unavailable;
      return;
    }
    return () => widget.remove(id);
  }, [siteKey, action, ready, resetKey, onToken, theme, language, text]);

  if (!siteKey) return null;
  return <>
    <Script id="zen-turnstile" src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} onError={() => setFailed(true)} />
    <div ref={container} />
    {failed && <p role="status">{text.waiting}</p>}
  </>;
}
