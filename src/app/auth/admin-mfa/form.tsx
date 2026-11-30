'use client';

import Image from 'next/image';
import { useActionState, useState } from 'react';
import { startAdminMfa, verifyAdminMfa, type MfaState } from './actions';

function ManualSetup({ setupKey }: { setupKey: string }) {
  const [message, setMessage] = useState('');

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(setupKey);
      setMessage('Kunci disalin. Hapus dari clipboard setelah digunakan.');
    } catch {
      setMessage('Gagal menyalin. Pilih dan salin kunci secara manual.');
    }
  }

  return <details className="rounded-lg border border-line p-3 text-sm" onToggle={() => setMessage('')}>
    <summary className="cursor-pointer py-2 font-bold">Tidak bisa memindai QR? Gunakan kunci penyiapan</summary>
    <div className="mt-2 grid gap-3">
      <p className="text-secondary">Di Google Authenticator, pilih Masukkan kunci penyiapan. Isi nama akun <strong>ZEN MODS</strong>, masukkan kunci di bawah, dan pilih <strong>Berbasis waktu</strong>.</p>
      <div className="grid gap-1">
        <span>Kunci penyiapan</span>
        <code className="select-all break-all rounded-lg bg-canvas p-2" dir="ltr">{setupKey}</code>
      </div>
      <button type="button" className="min-h-11 rounded-lg border border-line px-3 font-bold" onClick={copyKey}>Salin kunci</button>
      {message && <p role="status">{message}</p>}
      <p className="text-secondary">Jangan bagikan kunci ini. Masukkan kode enam digit dari authenticator untuk menyelesaikan pendaftaran.</p>
    </div>
  </details>;
}

export function AdminMfaForm({ factors }: { factors: { id: string; name: string }[] }) {
  const [setup, enroll, enrolling] = useActionState<MfaState, FormData>(startAdminMfa, {});
  const [result, verify, verifying] = useActionState<MfaState, FormData>(verifyAdminMfa, {});
  if (!factors.length && !setup.enrollment) return <form action={enroll} className="grid gap-3">
    <p className="text-sm text-secondary">Daftarkan aplikasi authenticator sebelum membuka panel admin.</p>
    <button className="min-h-11 rounded-full bg-brand px-4 font-bold text-canvas" disabled={enrolling}>{enrolling ? 'Menyiapkan…' : 'Daftarkan authenticator'}</button>
    {setup.error && <p role="alert" className="text-sm">{setup.error}</p>}
  </form>;

  return <form action={verify} className="grid gap-3">
    {setup.enrollment ? <>
      <p className="text-sm text-secondary">Pindai QR ini di aplikasi authenticator atau gunakan kunci penyiapan. Jangan bagikan QR maupun kunci.</p>
      <Image src={setup.enrollment.qr} alt="QR pendaftaran authenticator" width={208} height={208} unoptimized className="mx-auto bg-white p-2" />
      <ManualSetup setupKey={setup.enrollment.setupKey} />
      <input type="hidden" name="factorId" value={setup.enrollment.id} />
    </> : factors.length === 1 ? <input type="hidden" name="factorId" value={factors[0].id} /> : <label className="grid gap-1 text-sm">Authenticator
      <select name="factorId" className="min-h-11 rounded-lg border border-line bg-canvas p-2">{factors.map((factor) => <option key={factor.id} value={factor.id}>{factor.name}</option>)}</select>
    </label>}
    <label className="grid gap-1 text-sm">Kode authenticator
      <input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required className="min-h-11 rounded-lg border border-line bg-canvas p-2 tracking-widest" />
    </label>
    {result.error && <p role="alert" className="text-sm">{result.error}</p>}
    <button className="min-h-11 rounded-full bg-brand px-4 font-bold text-canvas" disabled={verifying}>{verifying ? 'Memeriksa…' : 'Verifikasi dan buka admin'}</button>
  </form>;
}
