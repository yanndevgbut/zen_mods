'use client';

import { useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';
import { mockApps } from '@/data/mockApps';
import type { AppItem } from '@/types/app';

const key = 'zen-mods.catalog.v1';
const event = 'zen-mods:catalog';
let cachedRaw: string | null | undefined;
let cached = mockApps;
let fallback: AppItem[] | undefined;

function snapshot() {
  try {
    if (fallback) return fallback;
    const raw = localStorage.getItem(key);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        cached = Array.isArray(parsed) ? parsed : mockApps;
      } catch {
        cached = mockApps;
      }
    }
    return cached;
  } catch {
    return cached;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener(event, listener);
  const sync = (e: StorageEvent) => { if (e.key === key || e.key === null) listener(); };
  window.addEventListener('storage', sync);
  return () => {
    window.removeEventListener(event, listener);
    window.removeEventListener('storage', sync);
  };
}

const setApps: Dispatch<SetStateAction<AppItem[]>> = (update) => {
  const next = typeof update === 'function' ? update(snapshot()) : update;
  try {
    localStorage.setItem(key, JSON.stringify(next));
    fallback = undefined;
  } catch {
    fallback = next;
  }
  window.dispatchEvent(new Event(event));
};

export function useCatalog() {
  const apps = useSyncExternalStore(subscribe, snapshot, () => mockApps);
  return { apps, setApps };
}
