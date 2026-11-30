'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Send } from 'lucide-react';
import { AdminSearch } from '@/components/admin/shell';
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
        <AdminSearch path="/admin/messages" query={query} label="Cari penerima" placeholder="Cari nama atau email..." />
      </div>
      {lookupError ? <p className="za-form-error" role="alert">{lookupError}</p> : !recipients.length && (
        <p className="za-sub">{query ? 'Tidak ada penerima yang cocok. Coba nama atau email lain.' : 'Tidak ada penerima di halaman ini.'}</p>
      )}
      <form className="za-editor" method="post" onSubmit={send} aria-busy={busy}>
        <label className="za-field za-full">Penerima
          <select name="recipient" className="za-input" value={recipient?.id ?? ''} required disabled={busy || !options.length} onChange={(event) => {
            setRecipient(options.find((user) => user.id === event.target.value) ?? null);
            setError('');
            setConfirmation('');
          }}>
            <option value="">Pilih penerima</option>
            {options.map((user) => <option key={user.id} value={user.id}>{recipientLabel(user)}</option>)}
          </select>
        </label>
        {children && <div className="za-full">{children}</div>}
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
