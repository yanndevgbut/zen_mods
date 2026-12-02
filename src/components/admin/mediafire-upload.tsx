'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Upload } from 'lucide-react';

const endpoint = '/admin/mediafire/upload';

async function request(fields: Record<string, string | number>) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || 'Permintaan gagal. Periksa sesi admin lalu coba lagi.');
  return result;
}

function uploadFile(url: string, publishableKey: string, file: File, update: (progress: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fail = () => reject(new Error('Gagal mengunggah ke penyimpanan sementara. Pilih file dan coba lagi.'));
    xhr.open('PUT', url);
    xhr.timeout = 300_000;
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('apikey', publishableKey);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) update(Math.round(event.loaded / event.total * 100));
    };
    xhr.onload = () => { if (xhr.status >= 200 && xhr.status < 300) resolve(); else fail(); };
    xhr.onerror = fail;
    xhr.ontimeout = fail;
    xhr.onabort = fail;
    xhr.send(file);
  });
}

export function MediaFireUpload({ enabled, maxBytes }: { enabled: boolean; maxBytes: number }) {
  const picker = useRef<HTMLInputElement>(null);
  const resultField = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<'idle' | 'prepare' | 'upload' | 'finish'>('idle');
  const [progress, setProgress] = useState(0);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const pending = phase !== 'idle';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || pending) return;
    const file = picker.current?.files?.[0];
    if (!file) return;
    setError('');
    setLink('');
    setCopied(false);
    if (!/\.apk$/i.test(file.name) || file.size < 4 || file.size > maxBytes) {
      setError('Pilih file .apk yang valid, maksimal 50 MB.');
      return;
    }
    const info = { name: file.name, size: file.size };
    setPhase('prepare');
    setProgress(0);
    try {
      const { id, uploadUrl, publishableKey } = await request({ ...info, stage: 'prepare' });
      setPhase('upload');
      await uploadFile(uploadUrl, publishableKey, file, setProgress);
      setPhase('finish');
      const result = await request({ ...info, stage: 'finish', id });
      setLink(result.link);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Upload gagal.');
    } finally {
      setPhase('idle');
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      resultField.current?.focus();
      resultField.current?.select();
    }
  }

  return <section className="za-panel za-mediafire" aria-labelledby="za-mediafire-title">
    <div className="za-panel-head"><h2 id="za-mediafire-title">Upload APK</h2></div>
    <p className="za-sub">Salin link berbagi MediaFire ke kolom Link VIP. Upload ini tidak menerbitkan rilis.</p>
    {!enabled && <p className="za-form-error" role="alert">Upload belum dikonfigurasi di server.</p>}
    <form className="za-mediafire-form" onSubmit={submit}>
      <label className="za-field" htmlFor="za-mediafire-file">File APK</label>
      <input className="za-input" ref={picker} id="za-mediafire-file" type="file" accept=".apk,application/vnd.android.package-archive" required disabled={!enabled || pending} aria-describedby="za-mediafire-limit" />
      <p className="za-sub" id="za-mediafire-limit">Satu file .apk, maksimal 50 MB.</p>
      <button type="submit" className="za-button za-primary" disabled={!enabled || pending}><Upload size={16} aria-hidden />Upload ke MediaFire</button>
    </form>
    {pending && <div className="za-mediafire-form">
      <p role="status" className="za-sub">{phase === 'prepare' ? 'Menyiapkan upload…' : phase === 'upload' ? 'Mengunggah ke penyimpanan sementara…' : 'Mengirim APK ke MediaFire dan menunggu konfirmasi…'}</p>
      <progress aria-label="Progres upload APK" max={100} value={phase === 'upload' ? progress : undefined} />
    </div>}
    {error && <p className="za-form-error" role="alert">{error}</p>}
    {link && <div className="za-mediafire-form">
      <p role="status" className="za-sub">{copied ? 'Link disalin.' : 'Upload selesai.'}</p>
      <label className="za-field" htmlFor="za-mediafire-result">Link berbagi MediaFire</label>
      <input className="za-input" id="za-mediafire-result" ref={resultField} readOnly value={link} />
      <div className="za-mediafire-actions">
        <button type="button" className="za-button za-secondary" onClick={copyLink}><Copy size={16} aria-hidden />Salin link</button>
        <a className="za-button za-secondary" href={link} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden />Buka di MediaFire</a>
      </div>
    </div>}
  </section>;
}
