'use client';

import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import type { Theme } from '@/lib/preferences';
import { EmptyState } from './EmptyState';
import { RequestCard } from './RequestCard';
import { RequestForm } from './RequestForm';
import { RequestHeader, RequestNav } from './RequestHeader';
import { StatusFilterPills } from './StatusFilterPills';
import type { RequestFilter, RequestRow } from './request-data';
import styles from './request.module.css';

function RequestSheet({ title, children, onClose, busy = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className={styles.sheet} aria-labelledby="request-sheet-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <header className={styles.sheetHeader}><h2 id="request-sheet-title">{title}</h2><button type="button" className={styles.iconButton} aria-label="Tutup" onClick={onClose} disabled={busy}><X size={20} aria-hidden /></button></header>
    {children}
  </dialog>;
}

export function RequestBoard({ requests, truncated = false, siteKey, theme, canSubmit }: { requests: RequestRow[] | null; truncated?: boolean; siteKey: string; theme: Theme; canSubmit: boolean }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [filter, setFilter] = useState<RequestFilter>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(24);
  const [sheet, setSheet] = useState<'create' | RequestRow>();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const timeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timeout.current), []);

  function notify(message: string) {
    window.clearTimeout(timeout.current);
    setToast(message);
    timeout.current = window.setTimeout(() => setToast(''), 2400);
  }
  const refresh = () => startRefresh(() => router.refresh());
  const reset = () => { setFilter('all'); setQuery(''); setLimit(24); };
  const create = () => setSheet('create');
  const close = () => setSheet(undefined);
  async function copy(url: string) {
    try { await navigator.clipboard.writeText(url); notify('Link disalin.'); }
    catch { notify('Link tidak dapat disalin.'); }
  }

  const matches = (requests ?? []).filter((request) => request.app_name.toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID')));
  const counts = { all: matches.length, pending: 0, approved: 0, in_progress: 0, rejected: 0 };
  for (const request of matches) counts[request.status] += 1;
  const rows = filter === 'all' ? matches : matches.filter((request) => request.status === filter);

  return <main id="main-content" tabIndex={-1} className={styles.page} lang="id">
    <RequestHeader onCreate={canSubmit ? create : undefined} />
    {requests && <div className={styles.toolbar}>
      <label className={styles.search}><Search size={18} aria-hidden /><input type="search" aria-label="Cari nama aplikasi" placeholder="Cari nama aplikasi" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(24); }} /></label>
      <StatusFilterPills active={filter} counts={counts} onChange={(next) => { setFilter(next); setLimit(24); }} />
    </div>}
    {truncated && <p className={styles.hint}>Menampilkan 5.000 request terbaru.</p>}
    <div aria-busy={refreshing}>
      {refreshing ? <RequestSkeleton /> : requests === null ? <section className={styles.empty}><h2>Riwayat tidak dapat dimuat</h2><p>Muat ulang daftar request.</p><button type="button" className={styles.secondary} onClick={refresh}>Coba lagi</button></section>
        : rows.length ? <div className={styles.grid}>{rows.slice(0, limit).map((request) => <RequestCard key={request.id} request={request} onOpen={() => setSheet(request)} onCopy={copy} />)}</div>
          : <EmptyState filtered={filter !== 'all' || query.trim() !== ''} onCreate={create} onReset={reset} />}
      {!refreshing && rows.length > limit && <button type="button" className={`${styles.secondary} ${styles.loadMore}`} onClick={() => setLimit((current) => current + 24)}>Tampilkan lebih banyak</button>}
    </div>
    <RequestNav />
    <div role="status" className={toast && !sheet ? styles.toast : styles.sr}>{!sheet ? toast : ''}</div>
    {sheet === 'create' ? <RequestSheet title="Buat request" onClose={close} busy={busy}>
      <RequestForm siteKey={siteKey} theme={theme} onPending={setBusy} onSaved={() => { close(); reset(); notify('Request dikirim.'); refresh(); }} />
    </RequestSheet> : sheet && <RequestSheet title="Detail request" onClose={close}>
      <div className={styles.detail}><RequestCard request={sheet} onCopy={copy} /></div>
      <p role="status" className={toast ? styles.sheetToast : styles.sr}>{toast}</p>
    </RequestSheet>}
  </main>;
}

export function RequestSkeleton() {
  return <div className={styles.grid} role="status" aria-label="Memuat riwayat request">
    {[0, 1, 2, 3].map((item) => <div className={styles.skeleton} key={item} aria-hidden><span /><span /><span /></div>)}
  </div>;
}
