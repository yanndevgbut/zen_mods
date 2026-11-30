'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';

const cleanQuery = (value: string) => value.replace(/\0/g, '').trim().slice(0, 120);

export function useLiveUserSearch(path: '/admin/users' | '/admin/messages', query: string) {
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [settledQuery, setSettledQuery] = useState(query);
  const [debouncing, setDebouncing] = useState(false);
  const [navigating, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const value = draft ?? query;

  if (!debouncing && !navigating && settledQuery !== query) {
    setSettledQuery(query);
    setDraft(null);
  }

  useEffect(() => {
    function restoreSearch() {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      setDebouncing(false);
      setDraft(cleanQuery(new URLSearchParams(window.location.search).get('q') ?? ''));
    }
    window.addEventListener('popstate', restoreSearch);
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      window.removeEventListener('popstate', restoreSearch);
    };
  }, []);

  function navigate(term: string) {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const href = term ? `${path}?${new URLSearchParams({ q: term })}` : path;
    // Drop page on every new search. App Router supersedes older navigations.
    startTransition(() => router.replace(href, { scroll: false }));
    setDebouncing(false);
  }

  function update(next: string) {
    setDraft(next);
    const term = cleanQuery(next);
    if (term === cleanQuery(value)) return;
    if (timer.current !== null) clearTimeout(timer.current);
    setDebouncing(true);
    timer.current = setTimeout(() => navigate(term), 300);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate(cleanQuery(value));
  }

  return { path, value, update, submit, pending: debouncing || navigating || cleanQuery(value) !== query };
}

export function LiveUserSearch({ search, label }: { search: ReturnType<typeof useLiveUserSearch>; label: string }) {
  return (
    <form className="za-search" action={search.path} onSubmit={search.submit} role="search" aria-label={label}>
      <input type="search" name="q" value={search.value} onChange={(event) => search.update(event.target.value)} maxLength={120} aria-label={label} placeholder="Cari nama atau email..." />
      <button type="submit" className="za-search-submit" aria-label={label}><Search size={16} aria-hidden="true" /></button>
      <span className="za-link-pending" data-pending={search.pending} role="status">{search.pending && <span className="za-sr">Mencari…</span>}</span>
    </form>
  );
}
