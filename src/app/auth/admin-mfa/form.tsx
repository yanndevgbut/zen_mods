'use client';

import Image from 'next/image';
import { useActionState } from 'react';
import { startAdminMfa, verifyAdminMfa, type MfaState } from './actions';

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
      <p className="text-sm text-secondary">Pindai QR ini di aplikasi authenticator. Jangan bagikan QR.</p>
      <Image src={setup.enrollment.qr} alt="QR pendaftaran authenticator" width={208} height={208} unoptimized className="mx-auto bg-white p-2" />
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
