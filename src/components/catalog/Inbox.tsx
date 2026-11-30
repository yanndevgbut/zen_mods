'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, Mail } from 'lucide-react';
import { loadInbox, openInboxMessage } from '@/app/(store)/actions';
import { VerifiedBadge } from './VerifiedBadge';

const formatDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function InboxLoading({ detail = false }: { detail?: boolean }) {
  return <div className="store-inbox-loading" role="status">
    <span className="store-inbox-envelope" aria-hidden="true">
      <span className="store-inbox-envelope-letter" />
      <span className="store-inbox-envelope-pocket" />
      <span className="store-inbox-envelope-flap" />
    </span>
    <p>{detail ? 'Memuat pesan…' : 'Memuat Inbox…'}</p>
  </div>;
}

export function Inbox() {
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Awaited<ReturnType<typeof loadInbox>> | null>(null);
  const [message, setMessage] = useState<NonNullable<Awaited<ReturnType<typeof openInboxMessage>>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [detailError, setDetailError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    loadInbox(page).then((result) => { if (active) setList(result); }, () => { if (active) setList({ error: true }); });
    return () => { active = false; };
  }, [page, retry]);

  async function show(id: string) {
    setSelected(id);
    setLoading(true);
    setDetailError(false);
    try {
      const item = await openInboxMessage(id);
      if (!item) { setDetailError(true); return; }
      setMessage(item);
      setList((previous) => previous?.messages ? { ...previous, messages: previous.messages.map((row) => row.id === id ? { ...row, read_at: item.read_at } : row) } : previous);
    } catch { setDetailError(true); }
    finally { setLoading(false); }
  }

  return <>
    <h2>Inbox</h2>
    {selected ? <>
      <button type="button" className="store-account-back" disabled={loading} onClick={() => { setSelected(null); setMessage(null); }}><ChevronLeft size={18} aria-hidden /> Kembali ke daftar pesan</button>
      {loading ? <InboxLoading detail /> : detailError ? <><p role="alert">Pesan belum dapat dibuka.</p><button type="button" className="store-account-back" onClick={() => void show(selected)}>Coba lagi</button></> : message && <article className="store-inbox-message">
        <h3>{message.title}</h3>
        <p className="store-verified-name">Admin ZEN MODS <VerifiedBadge /></p>
        <p><time dateTime={message.sent_at}>{formatDate.format(new Date(message.sent_at))}</time></p>
        <p className="store-description">{message.body}</p>
      </article>}
    </> : !list ? <InboxLoading /> : list.error ? <><p role="alert">Inbox belum dapat dimuat.</p><button type="button" className="store-account-back" onClick={() => { setList(null); setRetry((n) => n + 1); }}>Coba lagi</button></> : !list.messages?.length ? <p>Belum ada pesan.</p> : <ul className="store-inbox-list">{list.messages.map((row) => <li key={row.id}>
      <button type="button" onClick={() => void show(row.id)}><Mail size={18} aria-hidden /><span><strong>{row.title}</strong><small><time dateTime={row.sent_at}>{formatDate.format(new Date(row.sent_at))}</time>{!row.read_at && ' · Belum dibaca'}</small></span></button>
    </li>)}</ul>}
    {!selected && list?.messages && (page > 1 || list.hasNext) && <nav className="store-inbox-pages" aria-label="Halaman Inbox">
      {page > 1 && <button type="button" className="store-account-back" onClick={() => { setList(null); setPage(page - 1); }}>Sebelumnya</button>}
      {list.hasNext && <button type="button" className="store-account-back" onClick={() => { setList(null); setPage(page + 1); }}>Berikutnya</button>}
    </nav>}
  </>;
}
