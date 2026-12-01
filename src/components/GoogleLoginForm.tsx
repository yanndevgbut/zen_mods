'use client';

import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { Turnstile } from './Turnstile';

export function GoogleLoginForm({ admin = false, siteKey }: { admin?: boolean; siteKey: string }) {
  const [token, setToken] = useState('');
  return <form action={admin ? '/auth/admin-google' : '/auth/google'} method="post" className="grid gap-3">
    <input name="cf-turnstile-response" type="hidden" value={token} />
    <Turnstile siteKey={siteKey} action={admin ? 'admin_google_login' : 'google_login'} onToken={setToken} />
    <button disabled={Boolean(siteKey) && !token} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-3 font-bold text-canvas disabled:opacity-60"><LogIn size={18} aria-hidden /> {siteKey && !token ? 'Menunggu verifikasi…' : 'Masuk dengan Google'}</button>
  </form>;
}
