'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Send } from 'lucide-react';
import { LiveUserSearch, useLiveUserSearch } from '@/components/admin/live-user-search';
import { CatalogVerification } from '@/components/admin/catalog-verification';
import { countAdminBroadcastRecipients, sendAdminBroadcast, sendAdminMessage } from './actions';
import { messageBodyLimit, messageSendFailure, messageTitleLimit } from './limits';

type Recipient = { id: string; name: string; email: string | null };
const recipientLabel = (recipient: Recipient) => `${recipient.name} (${recipient.email || recipient.id})`;

export function MessageComposer({ recipients, query, lookupError, children }: {
  recipients: Recipient[];
  query: string;
  lookupError?: string;
  children: ReactNode;
}) {
  const search = useLiveUserSearch('/admin/messages', query);
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [audience, setAudience] = useState<'single' | 'all'>('single');
  const [draft, setDraft] = useState<{ fields: FormData; id: string; count: number }>();
  const attempt = useRef<{ title: string; body: string; id: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const delivered = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const sending = useRef(false);
  const options = recipient && !recipients.some((user) => user.id === recipient.id) ? [recipient, ...recipients] : recipients;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || draft || (audience === 'single' && !recipient)) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    sending.current = true;
    setBusy(true);
    setError('');
    setConfirmation('');
    try {
      if (audience === 'all') {
        const result = await countAdminBroadcastRecipients();
        if (result.data === undefined) { setError(result.error); return; }
        const title = String(fields.get('title')).trim();
        const body = String(fields.get('body')).replace(/\r\n?/g, '\n').trim();
        if (!attempt.current || attempt.current.title !== title || attempt.current.body !== body) {
          attempt.current = { title, body, id: crypto.randomUUID() };
        }
        setDraft({ fields, id: attempt.current.id, count: result.data });
        return;
      }
      const result = await sendAdminMessage(fields);
      if (!result.ok) { setError(result.error); return; }
      form.reset();
      setRecipient(null);
      setConfirmation('Pesan berhasil dikirim ke kotak masuk penerima.');
    } catch { setError(messageSendFailure); }
    finally { sending.current = false; setBusy(false); }
  }

  return (
    <section className="za-panel" aria-labelledby="za-messages-title">
      <div className="za-panel-head">
        <div>
          <h2 id="za-messages-title">Tulis Pesan</h2>
          <p className="za-sub">Kirim pesan ke kotak masuk satu atau semua pengguna ZEN MODS.</p>
        </div>
        {audience === 'single' && <LiveUserSearch search={search} label="Cari penerima" />}
      </div>
      {audience === 'single' && (search.pending ? <p className="za-sub" aria-hidden="true">Mencari…</p> : lookupError ? <p className="za-form-error" role="alert">{lookupError}</p> : !recipients.length && (
        <p className="za-sub">{query ? 'Tidak ada penerima yang cocok. Coba nama atau email lain.' : 'Tidak ada penerima di halaman ini.'}</p>
      ))}
      <form ref={formRef} className="za-editor" method="post" onSubmit={send} aria-busy={busy}>
        <label className="za-field za-full">Kirim ke
          <select className="za-input" value={audience} disabled={busy} onChange={(event) => {
            setAudience(event.target.value === 'all' ? 'all' : 'single');
            setError('');
            setConfirmation('');
          }}>
            <option value="single">Satu pengguna</option>
            <option value="all">Semua pengguna</option>
          </select>
        </label>
        {audience === 'all' ? <p className="za-sub za-full">Pesan masuk ke kotak masuk semua akun Free dan VIP yang tidak diblokir. Tidak dikirim lewat email.</p> : <>
        <label className="za-field za-full">Penerima
          <select name="recipient" className="za-input" value={recipient?.id ?? ''} required disabled={busy || search.pending || !options.length} onChange={(event) => {
            setRecipient(options.find((user) => user.id === event.target.value) ?? null);
            setError('');
            setConfirmation('');
          }}>
            <option value="">Pilih penerima</option>
            {(search.pending ? (recipient ? [recipient] : []) : options).map((user) => <option key={user.id} value={user.id}>{recipientLabel(user)}</option>)}
          </select>
        </label>
        {!search.pending && children && <div className="za-full">{children}</div>}
        </>}
        <label className="za-field za-full">Subjek
          <input name="title" className="za-input" required maxLength={messageTitleLimit} disabled={busy} />
          <span className="za-sub">Maksimal {messageTitleLimit} karakter.</span>
        </label>
        <label className="za-field za-full">Isi pesan
          <textarea name="body" className="za-input" rows={8} required maxLength={messageBodyLimit} disabled={busy} />
          <span className="za-sub">Maksimal {messageBodyLimit} karakter.</span>
        </label>
        {error && <p className="za-form-error za-full" role="alert">{error}</p>}
        <div className="za-dialog-actions za-full">
          <button className="za-button za-primary" type="submit" disabled={busy || !!draft || (audience === 'single' && !recipient)}><Send size={16} aria-hidden="true" />{audience === 'all' ? (busy ? 'Menghitung penerima…' : 'Tinjau Pengiriman') : (busy ? 'Mengirim…' : 'Kirim Pesan')}</button>
        </div>
      </form>
      <div role="status" className={confirmation ? 'za-chip za-green' : undefined}>{confirmation}</div>
      {draft && <CatalogVerification
        title="Konfirmasi Kirim ke Semua Pengguna"
        description={`Subjek: ${String(draft.fields.get('title')).trim()}. Perkiraan penerima: ${draft.count.toLocaleString('id-ID')} akun. Masukkan kode authenticator baru untuk mengirim.`}
        submitLabel="Verifikasi dan Kirim ke Semua"
        onBack={() => setDraft(undefined)}
        onVerify={async (verification) => {
          const result = await sendAdminBroadcast(draft.id, draft.fields, verification);
          if (result.ok) delivered.current = result.count;
          return result;
        }}
        onSuccess={() => {
          setDraft(undefined);
          attempt.current = null;
          formRef.current?.reset();
          setRecipient(null);
          setAudience('single');
          setConfirmation(delivered.current ? `Pesan dikirim ke ${delivered.current.toLocaleString('id-ID')} akun.` : 'Tidak ada akun yang memenuhi syarat saat pengiriman.');
        }}
      />}
    </section>
  );
}
