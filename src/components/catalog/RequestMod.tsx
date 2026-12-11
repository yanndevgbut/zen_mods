'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { submitModRequest, type ProfileResult } from '@/app/(store)/actions';
import { Turnstile } from '@/components/Turnstile';
import type { Preferences } from '@/lib/preferences';
import { getStoreCopy } from './store-copy';

export function RequestMod({ siteKey, preferences, standalone = false }: { siteKey: string; preferences: Preferences; standalone?: boolean }) {
  const text = getStoreCopy(preferences.language);
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState('');
  const [result, submit, pending] = useActionState<ProfileResult, FormData>(async (previous, data) => {
    try {
      return await submitModRequest(previous, data);
    } finally {
      setToken('');
      setAttempt((current) => current + 1);
    }
  }, { status: 'idle', message: '' });
  const [draft, setDraft] = useState({ appName: '', appUrl: '', modDetails: '', description: '' });
  const update = (field: keyof typeof draft, value: string) => setDraft((previous) => ({ ...previous, [field]: value }));
  return <>
    {!standalone && <>
      <Link href="/" className="store-account-back"><ChevronLeft size={18} aria-hidden /> {text.back}</Link>
      <h2>Request Mod</h2>
    </>}
    {result.status === 'saved' ? <p role="status">{result.message}</p> : <form action={submit} className="store-account-form">
      <label>{text.appName} <input name="appName" value={draft.appName} onChange={(event) => update('appName', event.target.value)} maxLength={160} required /></label>
      <label>{text.appLink} <input name="appUrl" type="url" value={draft.appUrl} onChange={(event) => update('appUrl', event.target.value)} placeholder="https://…" maxLength={2048} required /></label>
      <p>{text.linkHint}</p>
      <label>{text.modDetails} <textarea name="modDetails" value={draft.modDetails} onChange={(event) => update('modDetails', event.target.value)} rows={2} maxLength={1000} required /></label>
      <label>{text.description} <textarea name="description" value={draft.description} onChange={(event) => update('description', event.target.value)} rows={3} maxLength={2000} required /></label>
      {result.status === 'error' && <p role="alert">{result.message}</p>}
      <input name="cf-turnstile-response" type="hidden" value={token} />
      <Turnstile siteKey={siteKey} action="mod_request" resetKey={attempt} onToken={setToken} language={preferences.language} theme={preferences.theme} />
      <button className="store-download store-download-large" disabled={pending || (Boolean(siteKey) && !token)}>{pending ? text.sending : siteKey && !token ? text.verifying : text.sendRequest}</button>
    </form>}
  </>;
}
