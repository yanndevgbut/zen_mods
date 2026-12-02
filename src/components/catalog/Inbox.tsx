'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, Mail } from 'lucide-react';
import { loadInbox, openInboxMessage } from '@/app/(store)/actions';
import type { Language } from '@/lib/preferences';
import { VerifiedBadge } from './VerifiedBadge';

const dateOptions = { dateStyle: 'medium', timeStyle: 'short' } as const;
const inboxDates = {
  id: new Intl.DateTimeFormat('id-ID', dateOptions),
  en: new Intl.DateTimeFormat('en-US', dateOptions),
};

const copy = {
  id: {
    inbox: 'Inbox', loadingMessage: 'Memuat pesan…', loadingInbox: 'Memuat Inbox…',
    back: 'Kembali ke daftar pesan', messageError: 'Pesan belum dapat dibuka.', retry: 'Coba lagi',
    inboxError: 'Inbox belum dapat dimuat.', empty: 'Belum ada pesan.', unread: 'Belum dibaca',
    pages: 'Halaman Inbox', previous: 'Sebelumnya', next: 'Berikutnya',
  },
  en: {
    inbox: 'Inbox', loadingMessage: 'Loading message…', loadingInbox: 'Loading inbox…',
    back: 'Back to messages', messageError: 'Could not open this message.', retry: 'Try again',
    inboxError: 'Could not load the inbox.', empty: 'No messages yet.', unread: 'Unread',
    pages: 'Inbox pages', previous: 'Previous', next: 'Next',
  },
} satisfies Record<Language, Record<string, string>>;

function InboxLoading({ label }: { label: string }) {
  return <div className="store-inbox-loading" role="status">
    <span className="store-inbox-envelope" aria-hidden="true">
      <span className="store-inbox-envelope-letter" />
      <span className="store-inbox-envelope-pocket" />
      <span className="store-inbox-envelope-flap" />
    </span>
    <p>{label}</p>
  </div>;
}

export function Inbox({ language = 'id' }: { language?: Language }) {
  const text = copy[language];
  const formatDate = inboxDates[language];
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
    <h2>{text.inbox}</h2>
    {selected ? <>
      <button type="button" className="store-account-back" disabled={loading} onClick={() => { setSelected(null); setMessage(null); }}><ChevronLeft size={18} aria-hidden /> {text.back}</button>
      {loading ? <InboxLoading label={text.loadingMessage} /> : detailError ? <><p role="alert">{text.messageError}</p><button type="button" className="store-account-back" onClick={() => void show(selected)}>{text.retry}</button></> : message && <article className="store-inbox-message">
        <h3>{message.title}</h3>
        <p className="store-verified-name">Admin ZEN MODS <VerifiedBadge language={language} /></p>
        <p><time dateTime={message.sent_at}>{formatDate.format(new Date(message.sent_at))}</time></p>
        <p className="store-description">{message.body}</p>
      </article>}
    </> : !list ? <InboxLoading label={text.loadingInbox} /> : list.error ? <><p role="alert">{text.inboxError}</p><button type="button" className="store-account-back" onClick={() => { setList(null); setRetry((n) => n + 1); }}>{text.retry}</button></> : !list.messages?.length ? <p>{text.empty}</p> : <ul className="store-inbox-list">{list.messages.map((row) => <li key={row.id}>
      <button type="button" onClick={() => void show(row.id)}><Mail size={18} aria-hidden /><span><strong>{row.title}</strong><small><time dateTime={row.sent_at}>{formatDate.format(new Date(row.sent_at))}</time>{!row.read_at && ` · ${text.unread}`}</small></span></button>
    </li>)}</ul>}
    {!selected && list?.messages && (page > 1 || list.hasNext) && <nav className="store-inbox-pages" aria-label={text.pages}>
      {page > 1 && <button type="button" className="store-account-back" onClick={() => { setList(null); setPage(page - 1); }}>{text.previous}</button>}
      {list.hasNext && <button type="button" className="store-account-back" onClick={() => { setList(null); setPage(page + 1); }}>{text.next}</button>}
    </nav>}
  </>;
}
