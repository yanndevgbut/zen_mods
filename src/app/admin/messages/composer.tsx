'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Send } from 'lucide-react';
import { LiveUserSearch, useLiveUserSearch } from '@/components/admin/live-user-search';
import { sendAdminMessage } from './actions';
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const sending = useRef(false);
  const options = recipient && !recipients.some((user) => user.id === recipient.id) ? [recipient, ...recipients] : recipients;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || !recipient) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    sending.current = true;
    setBusy(true);
    setError('');
    setConfirmation('');
    try {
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
          <p className="za-sub">Kirim pesan ke kotak masuk satu pengguna ZEN MODS.</p>
        </div>
        <LiveUserSearch search={search} label="Cari penerima" />
      </div>
      {search.pending ? <p className="za-sub" aria-hidden="true">Mencari…</p> : lookupError ? <p className="za-form-error" role="alert">{lookupError}</p> : !recipients.length && (
        <p className="za-sub">{query ? 'Tidak ada penerima yang cocok. Coba nama atau email lain.' : 'Tidak ada penerima di halaman ini.'}</p>
      )}
      <form className="za-editor" method="post" onSubmit={send} aria-busy={busy}>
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
          <button className="za-button za-primary" type="submit" disabled={busy || !recipient}><Send size={16} aria-hidden="true" />{busy ? 'Mengirim…' : 'Kirim Pesan'}</button>
        </div>
      </form>
      <div role="status" className={confirmation ? 'za-chip za-green' : undefined}>{confirmation}</div>
    </section>
  );
}
