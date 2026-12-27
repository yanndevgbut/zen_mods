'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { defaultRangeExtractor, useWindowVirtualizer } from '@tanstack/react-virtual';
import { Check, Inbox, MessageSquare, X } from 'lucide-react';
import { reviewAdminRequest } from '@/app/admin/actions';
import { loadAdminRequests } from '@/app/admin/requests/load';
import { mutationFailure, type AdminRequest, type AdminRequestBatch, type AdminRequestFilter, type AdminResult, type RequestDecision } from '@/data/admin';
import { normalizeRequestLink } from '@/lib/request-link';
import { StatusBadge } from './catalog-table';
import { AdminLinkPending, AdminSearch, useAdminActions } from './shell';

const requestLabels = { pending: 'Menunggu', approved: 'Disetujui', in_progress: 'Dikerjakan', rejected: 'Ditolak' } as const;
const filters = { pending: 'Menunggu', in_progress: 'Dikerjakan', all: 'Semua request' } as const;
const loadError = 'Antrean request gagal dimuat.';
const estimateSize = () => 200;

export function RequestsView({ initial, filter, filterLinks, query }: {
  initial: AdminResult<AdminRequestBatch>;
  filter: AdminRequestFilter;
  filterLinks: Record<AdminRequestFilter, string>;
  query: string;
}) {
  const { notify } = useAdminActions();
  const [batch, setBatch] = useState(initial.data);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(initial.error ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [focusedId, setFocusedId] = useState<string>();
  const [scrollMargin, setScrollMargin] = useState(0);
  const pending = useRef(false);
  const reviewPending = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const cursor = batch?.next;
  const rows = batch?.rows;
  const focusedIndex = focusedId ? rows?.findIndex((row) => row.id === focusedId) ?? -1 : -1;

  const loadMore = useCallback(async () => {
    if (pending.current || cursor === null) return;
    pending.current = true;
    setLoading(true);
    setFetchError('');
    try {
      const { data, error } = await loadAdminRequests(query, filter, cursor ?? null);
      if (!data) { setFetchError(error); return; }
      setBatch((previous) => {
        if (!previous) return data;
        const seen = new Set(previous.rows.map((row) => row.id));
        return { rows: [...previous.rows, ...data.rows.filter((row) => !seen.has(row.id))], next: data.next };
      });
    } catch { setFetchError(loadError); }
    finally { pending.current = false; setLoading(false); }
  }, [cursor, filter, query]);

  useEffect(() => {
    if (!sentinel.current || !cursor || loading || fetchError || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void loadMore();
    }, { rootMargin: '0px 0px 320px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [cursor, loading, fetchError, loadMore]);

  useEffect(() => {
    const target = list.current;
    if (!target) return;
    const measure = () => setScrollMargin(target.getBoundingClientRect().top + window.scrollY);
    const observer = new ResizeObserver(measure);
    if (target.parentElement) observer.observe(target.parentElement);
    window.addEventListener('resize', measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  // Keep a keyboard-focused card mounted even when it scrolls out of view.
  const virtualizer = useWindowVirtualizer({
    count: rows?.length ?? 0,
    estimateSize,
    gap: 20,
    overscan: 2,
    scrollMargin,
    initialRect: { width: 0, height: 600 },
    getItemKey: (index) => rows?.[index]?.id ?? index,
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      if (focusedIndex >= 0 && !indexes.includes(focusedIndex)) indexes.push(focusedIndex);
      return indexes.sort((first, second) => first - second);
    },
  });

  async function decide(id: string, status: RequestDecision) {
    if (reviewPending.current) return;
    reviewPending.current = true;
    setBusy(id);
    setError('');
    try {
      const result = await reviewAdminRequest(id, status);
      if (!result.ok) { setError(result.error); return; }
      if (focusedId === id) heading.current?.focus({ preventScroll: true });
      setBatch((previous) => previous && ({ ...previous, rows: filter === 'all'
        ? previous.rows.map((row) => row.id === id ? { ...row, status } : row)
        : previous.rows.filter((row) => row.id !== id) }));
      notify(status === 'in_progress' ? 'Request mulai dikerjakan' : status === 'approved' ? 'Request disetujui' : 'Request ditolak');
    } catch { setError(mutationFailure); }
    finally { reviewPending.current = false; setBusy(null); }
  }

  return <section className="za-stack" aria-label="Moderasi request">
    <div className="za-panel-head za-request-head">
      <nav className="za-filters" aria-label="Filter antrean request">
        {(Object.keys(filters) as AdminRequestFilter[]).map((item) => <Link key={item} className="za-filter" href={filterLinks[item]} prefetch={false} aria-current={filter === item ? 'true' : undefined}>{filters[item]} <AdminLinkPending /></Link>)}
      </nav>
      <AdminSearch path="/admin/requests" query={query} filters={filter === 'pending' ? undefined : { filter }} label="Cari request" placeholder="Cari nama mod..." />
      <h2 ref={heading} tabIndex={-1} className="za-sub za-mono">{rows ? `${rows.length} request dimuat` : 'Daftar request'}</h2>
    </div>
    {error && <p className="za-form-error" role="alert">{error}</p>}
    <div ref={list} className="za-request-window" aria-busy={loading} style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map(({ index, key, start }) => {
        const row = rows?.[index];
        if (!row) return null;
        return <div key={key} data-index={index} ref={virtualizer.measureElement} className="za-request-window-row" style={{ transform: `translateY(${start - scrollMargin}px)` }}
          onFocusCapture={() => setFocusedId(row.id)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocusedId(undefined); }}>
          <RequestCard request={row} busy={busy} onDecide={decide} />
        </div>;
      })}
    </div>
    {batch && !rows?.length && cursor === null && <div className="za-panel za-blank"><Inbox size={24} aria-hidden="true" /><h2>Tidak ada request</h2><p className="za-sub">{query ? 'Coba kata pencarian lain.' : filter === 'pending' ? 'Tidak ada request yang menunggu tinjauan.' : 'Belum ada request untuk filter ini.'}</p></div>}
    <div ref={sentinel} className="za-request-more">
      {fetchError && <p className="za-form-error" role="alert">{fetchError}</p>}
      {loading && <p className="za-sub" role="status">Memuat request…</p>}
      {!loading && (cursor || fetchError) && <button type="button" className="za-button za-secondary" onClick={loadMore}>{fetchError ? 'Coba lagi' : 'Muat request berikutnya'}</button>}
    </div>
  </section>;
}

function RequestCard({ request, busy, onDecide }: { request: AdminRequest; busy: string | null; onDecide: (id: string, status: RequestDecision) => void }) {
  const appUrl = request.app_url && normalizeRequestLink(request.app_url);
  const requester = request.requester_name || (request.requester_exists ? 'Nama pemohon tidak tersedia' : 'Akun pemohon tidak tersedia');
  return <article className="za-panel za-request" aria-busy={busy === request.id}>
    <span className="za-request-icon"><MessageSquare size={19} aria-hidden="true" /></span>
    <div className="za-request-body">
      <h2>{request.app_name}</h2>
      <p className="za-sub">{request.kind === 'update' ? 'Pembaruan' : 'Mod baru'} · <bdi>{requester}</bdi></p>
      {appUrl && <p><a href={appUrl} target="_blank" rel="noopener noreferrer">Buka {new URL(appUrl).hostname} (tab baru)</a></p>}
      {request.mod_details && <p className="za-request-text"><strong>Bagian yang ingin dimodifikasi:</strong> {request.mod_details}</p>}
      <p className="za-request-text">{request.note}</p>
    </div>
    {request.status === 'pending' ? <div className="za-request-actions">
      <button type="button" className="za-button za-secondary" disabled={busy !== null} onClick={() => onDecide(request.id, 'rejected')} aria-label={`Tolak request ${request.app_name}`}><X size={16} aria-hidden="true" />Tolak</button>
      <button type="button" className="za-button za-primary" disabled={busy !== null} onClick={() => onDecide(request.id, 'in_progress')} aria-label={`Kerjakan request ${request.app_name}`}><Check size={16} aria-hidden="true" />Kerjakan</button>
    </div> : <div className="za-request-actions">
      <StatusBadge label={requestLabels[request.status]} tone={request.status === 'in_progress' ? 'review' : request.status === 'approved' ? 'live' : 'danger'} />
      {request.status === 'approved' && <button type="button" className="za-button za-primary" disabled={busy !== null} onClick={() => onDecide(request.id, 'in_progress')} aria-label={`Mulai kerjakan ${request.app_name}`}>Mulai kerjakan</button>}
    </div>}
  </article>;
}
