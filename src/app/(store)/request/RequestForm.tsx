'use client';

import { useActionState, useState } from 'react';
import { submitModRequest, type ProfileResult } from '@/app/(store)/actions';
import { Turnstile } from '@/components/Turnstile';
import type { Theme } from '@/lib/preferences';
import { normalizeRequestLink } from '@/lib/request-link';
import { modOptions, type ModOption } from './request-data';
import styles from './request.module.css';

export function RequestForm({ siteKey, theme, onSaved, onPending }: { siteKey: string; theme: Theme; onSaved: () => void; onPending: (pending: boolean) => void }) {
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [other, setOther] = useState('');
  const [selected, setSelected] = useState<ModOption[]>([]);
  const [touched, setTouched] = useState(false);
  const [result, submit, pending] = useActionState<ProfileResult, FormData>(async (previous, data) => {
    onPending(true);
    try {
      const response = await submitModRequest(previous, data);
      if (response.status === 'saved') onSaved();
      return response;
    } catch {
      return { status: 'error', message: 'Request gagal dikirim. Coba lagi.' };
    } finally {
      setToken('');
      setAttempt((current) => current + 1);
      onPending(false);
    }
  }, { status: 'idle', message: '' });

  const hasOther = selected.includes('Lainnya');
  const details = modOptions.filter((option) => selected.includes(option)).map((option) => option === 'Lainnya' ? `Lainnya: ${other.trim()}` : option).join('\n');
  const linkValid = Boolean(normalizeRequestLink(url.trim()));
  const invalid = touched && Boolean(url) && !linkValid;
  const valid = Boolean(name.trim() && linkValid && selected.length && (!hasOther || other.trim()) && description.trim());

  return <form action={submit} className={styles.form} noValidate onSubmit={(event) => {
    if (!valid || pending || (siteKey && !token)) event.preventDefault();
  }}>
    <label>Nama aplikasi<input name="appName" value={name} onChange={(event) => setName(event.target.value)} maxLength={160} required /></label>
    <label>Link aplikasi<input name="appUrl" type="url" value={url} onChange={(event) => setUrl(event.target.value)} onBlur={() => setTouched(true)} aria-invalid={invalid} aria-describedby="request-link-hint" placeholder="https://" maxLength={2048} required />
      <small id="request-link-hint" className={invalid ? styles.error : undefined}>{invalid ? 'Masukkan link yang valid dan diawali https://.' : 'Gunakan link HTTPS dari Play Store atau situs aplikasi yang ditemukan lewat Google.'}</small>
    </label>
    <fieldset><legend>Bagian yang ingin dimodifikasi</legend><div className={styles.chips}>
      {modOptions.map((option) => <button type="button" className={styles.pill} key={option} aria-pressed={selected.includes(option)} onClick={() => setSelected((prev) => prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option])}>{option}</button>)}
    </div></fieldset>
    {hasOther && <label>Bagian lainnya<input value={other} onChange={(event) => setOther(event.target.value)} maxLength={850} required /></label>}
    <input name="modDetails" type="hidden" value={details} />
    <label>Deskripsi<textarea name="description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={2000} required /><small className={styles.counter}>{description.length} / 2.000</small></label>
    {result.status === 'error' && <p className={styles.error} role="alert">{result.message}</p>}
    <input name="cf-turnstile-response" type="hidden" value={token} />
    <Turnstile siteKey={siteKey} action="mod_request" resetKey={attempt} onToken={setToken} language="id" theme={theme} />
    <div className={styles.submit}>
      <button className={styles.primary} disabled={!valid || pending || (Boolean(siteKey) && !token)}>{pending ? 'Mengirim…' : siteKey && !token ? 'Menunggu verifikasi…' : 'Kirim request'}</button>
    </div>
  </form>;
}
