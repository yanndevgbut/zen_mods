'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Crown, X } from 'lucide-react';
import { formatIdr, vipPriceIdr } from '@/data/vip';
import type { Language } from '@/lib/preferences';
import styles from './VipPromoPopup.module.css';

const storageKey = 'zen-vip-promo-seen-at';
const dayMs = 24 * 60 * 60 * 1000;
const delayMs = 4000;

const copy = {
  id: {
    title: 'Buka mod khusus VIP',
    body: 'Sekali bayar, akses penuh ke mod VIP, link unduhan khusus, dan tutorial mod.',
    points: ['Mod khusus VIP', 'Link unduhan VIP', 'Tutorial mod'],
    cta: `Lihat paket VIP — ${formatIdr(vipPriceIdr)}`,
    dismiss: 'Nanti saja',
    close: 'Tutup promo VIP',
  },
  en: {
    title: 'Unlock VIP-only mods',
    body: 'One payment, full access to VIP mods, dedicated download links, and mod tutorials.',
    points: ['VIP-only mods', 'VIP download links', 'Mod tutorials'],
    cta: `View VIP plan — ${formatIdr(vipPriceIdr)}`,
    dismiss: 'Maybe later',
    close: 'Close VIP promo',
  },
} as const satisfies Record<Language, { title: string; body: string; points: readonly string[]; cta: string; dismiss: string; close: string }>;

function recentlySeen() {
  try {
    const seen = Number(localStorage.getItem(storageKey));
    return Number.isFinite(seen) && seen > 0 && Date.now() - seen < dayMs;
  } catch {
    return true;
  }
}

export function VipPromoPopup({ language }: { language: Language }) {
  const text = copy[language];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (recentlySeen()) return;
    const timer = window.setTimeout(() => {
      setVisible(true);
      try { localStorage.setItem(storageKey, String(Date.now())); } catch { /* Private mode: show again next visit. */ }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!visible || !dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [visible]);

  if (!visible) return null;
  const close = () => setVisible(false);
  return <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="vip-promo-title" onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <button type="button" className={styles.close} onClick={close} aria-label={text.close}><X size={18} aria-hidden /></button>
    <span className={styles.crown}><Crown size={26} aria-hidden /></span>
    <h2 id="vip-promo-title">{text.title}</h2>
    <p>{text.body}</p>
    <ul>{text.points.map((point) => <li key={point}><Check size={15} aria-hidden /> {point}</li>)}</ul>
    <Link href="/vip/pricing" className={styles.cta} onClick={close}>{text.cta}</Link>
    <button type="button" className={styles.dismiss} onClick={close}>{text.dismiss}</button>
  </dialog>;
}
