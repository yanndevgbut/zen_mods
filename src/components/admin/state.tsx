'use client';

import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { initialRequests, initialSettings, initialUsers } from '@/data/admin';
import type { AdminRequest, AdminSettings, AdminUser } from '@/data/admin';

const key = 'zen-mods-admin-v1';
type State = { requests: AdminRequest[]; users: AdminUser[]; settings: AdminSettings };
const initial: State = { requests: initialRequests, users: initialUsers, settings: initialSettings };
const initialRaw = JSON.stringify(initial);
const listeners = new Set<() => void>();
let volatileRaw: string | undefined;

function snapshot() {
  if (volatileRaw !== undefined) return volatileRaw;
  try { return window.localStorage.getItem(key) ?? initialRaw; }
  catch { return initialRaw; }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function parse(raw: string): State {
  try {
    const data = JSON.parse(raw) as Partial<State>;
    return {
      requests: Array.isArray(data.requests) ? data.requests : initial.requests,
      users: Array.isArray(data.users) ? data.users : initial.users,
      settings: { ...initial.settings, ...data.settings },
    };
  } catch { return initial; }
}

function update(change: (current: State) => State) {
  const raw = JSON.stringify(change(parse(snapshot())));
  try {
    window.localStorage.setItem(key, raw);
    volatileRaw = undefined;
  } catch { volatileRaw = raw; }
  listeners.forEach((listener) => listener());
}

const Context = createContext<State | null>(null);

export function AdminStateProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => initialRaw);
  const state = useMemo(() => parse(raw), [raw]);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export function useAdminState() {
  const state = useContext(Context);
  if (!state) throw new Error('AdminStateProvider is required');
  return { ...state, update };
}
