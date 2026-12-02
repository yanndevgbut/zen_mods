'use client';

import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { Turnstile } from './Turnstile';
import type { Language, Theme } from '@/lib/preferences';

const copy = {
  id: { waiting: 'Menunggu verifikasi…', signIn: 'Masuk dengan Google' },
  en: { waiting: 'Waiting for verification…', signIn: 'Sign in with Google' },
};

export function GoogleLoginForm({ admin = false, siteKey, language = 'id', theme = 'dark' }: { admin?: boolean; siteKey: string; language?: Language; theme?: Theme }) {
  const [token, setToken] = useState('');
  const text = copy[admin ? 'id' : language];
  return <form action={admin ? '/auth/admin-google' : '/auth/google'} method="post" className="grid gap-3">
    <input name="cf-turnstile-response" type="hidden" value={token} />
    <Turnstile siteKey={siteKey} action={admin ? 'admin_google_login' : 'google_login'} onToken={setToken} language={admin ? 'id' : language} theme={admin ? 'dark' : theme} />
    <button disabled={Boolean(siteKey) && !token} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-3 font-bold text-[color:var(--accent-contrast)] disabled:opacity-60"><LogIn size={18} aria-hidden /> {siteKey && !token ? text.waiting : text.signIn}</button>
  </form>;
}
