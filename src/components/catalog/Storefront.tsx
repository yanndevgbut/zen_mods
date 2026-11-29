'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Bell, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, Download, Gamepad2, Grid2X2, Headphones, Heart, HelpCircle, History, House, Layers3, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Star, Wrench, X } from 'lucide-react';
import { useCatalog } from '@/lib/repositories/catalog';
import type { AppItem } from '@/types/app';

const categories = [['Semua', Grid2X2], ['Editing', SlidersHorizontal], ['Tools', Wrench], ['Streaming', Headphones], ['Game', Gamepad2]] as const;
const accounts = [{ name: 'Yann', email: 'yann@example.com', initial: 'Y' }, { name: 'Akun Demo', email: 'demo@example.com', initial: 'D' }];
const profileGroups = [
  [['Aplikasi & game mod saya', Layers3], ['Notifikasi & penawaran', Bell], ['Riwayat Unduhan & Patch', History], ['Daftar Keinginan (Wishlist)', Heart], ['ZEN Secure', ShieldCheck], ['ZEN Points', Star], ['Personalisasi & Akses', SlidersHorizontal]],
  [['Setelan', Settings], ['Bantuan & masukan', HelpCircle]],
] as const;
const mobileNav = [['Beranda', House], ['Aplikasi', Grid2X2], ['Telusuri', Search]] as const;
type MobileTab = Exclude<typeof mobileNav[number][0], 'Telusuri'>;
const desktopNav = ['Beranda', 'Aplikasi', 'Game', 'Unduhan'] as const;
type Tab = typeof desktopNav[number];
type Panel = 'detail' | 'search' | 'profile' | 'info';
type Personal = { history: string[]; wishlist: string[]; account: number; read: boolean };
const personalKey = 'zen-mods.personal.v1';
const personalEvent = 'zen-mods:personal';
const initial: Personal = { history: [], wishlist: [], account: 0, read: false };
let persisted: string | null | undefined;
let personal = initial;
function readPersonal() {
  try {
    const raw = localStorage.getItem(personalKey);
    if (raw !== persisted) {
      const value = raw ? JSON.parse(raw) : initial;
      personal = value && Array.isArray(value.history) && Array.isArray(value.wishlist) ? value : initial;
      persisted = raw;
    }
  } catch { /* browser storage unavailable */ }
  return personal;
}
function subscribePersonal(listener: () => void) {
  window.addEventListener(personalEvent, listener);
  window.addEventListener('storage', listener);
  return () => { window.removeEventListener(personalEvent, listener); window.removeEventListener('storage', listener); };
}
function updatePersonal(action: (previous: Personal) => Personal) {
  personal = action(readPersonal());
  try { persisted = JSON.stringify(personal); localStorage.setItem(personalKey, persisted); }
  catch { /* keep in-memory preview state */ }
  window.dispatchEvent(new Event(personalEvent));
}

function AppIcon({ app, size }: { app: AppItem; size: number }) {
  const [failed, setFailed] = useState('');
  return app.icon && failed !== app.icon
    ? <Image className="store-app-icon" src={app.icon} alt="" width={size} height={size} unoptimized onError={() => setFailed(app.icon)} />
    : <span className="store-app-icon store-placeholder" style={{ width: size, height: size }}><Layers3 size={size * .4} /></span>;
}
function Banner({ app, label }: { app: AppItem; label?: string }) {
  const [failed, setFailed] = useState('');
  return <span className="store-banner">{app.banner && failed !== app.banner
    ? <Image src={app.banner} alt="" fill sizes="(max-width: 767px) 88vw, 480px" unoptimized onError={() => setFailed(app.banner)} />
    : <span className="store-banner-fallback"><Layers3 size={42} /></span>}{label && <strong>{label}</strong>}</span>;
}
function Rating({ value }: { value: number }) {
  return <span className="store-rating" aria-label={`Rating ${value.toFixed(1)} dari 5`}><Star size={12} fill="currentColor" aria-hidden /> {value.toFixed(1)}</span>;
}
function Rail({ title, mode, children, controls = false }: { title: string; mode: string; children: ReactNode; controls?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ start: true, end: false });
  const refresh = () => {
    const node = track.current;
    if (node) setBounds({ start: node.scrollLeft < 2, end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 2 });
  };
  useEffect(() => {
    const node = track.current;
    if (!node || !controls) return;
    const observer = new ResizeObserver(refresh);
    observer.observe(node);
    for (const child of node.children) observer.observe(child);
    return () => observer.disconnect();
  }, [controls, children]);
  const shift = (direction: number) => {
    const node = track.current;
    const size = node?.firstElementChild?.getBoundingClientRect().width ?? 0;
    node?.scrollBy({ left: direction * (size + 12) });
  };
  return <section className={`store-section store-section-${mode}`} aria-label={title} data-enter={mode === 'hero' ? '' : undefined}>
    <div className="store-section-head"><h2>{title}</h2>{controls && <div className="store-rail-actions"><button className="store-icon-button" aria-label={`Geser ${title} ke kiri`} disabled={bounds.start} onClick={() => shift(-1)}><ChevronLeft size={18} /></button><button className="store-icon-button" aria-label={`Geser ${title} ke kanan`} disabled={bounds.end} onClick={() => shift(1)}><ChevronRight size={18} /></button></div>}</div>
    <div ref={track} className={`store-rail store-rail-${mode} no-scrollbar`} onScroll={controls ? refresh : undefined}>{children}</div>
  </section>;
}
function Dialog({ panel, close, children, title }: { panel: Panel; close: () => void; children: ReactNode; title: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    const opener = document.activeElement;
    if (!el) return;
    const old = document.body.style.overflow;
    el.showModal();
    el.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    document.body.style.overflow = 'hidden';
    return () => { el.close(); document.body.style.overflow = old; if (opener instanceof HTMLElement && opener.isConnected) opener.focus(); };
  }, []);
  return <dialog ref={ref} className={`store-dialog store-dialog-${panel}`} aria-label={title} onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="store-dialog-body"><div className="store-dialog-top"><span className="store-drag" aria-hidden /> <button className="store-icon-button" aria-label="Tutup" onClick={close}><X size={21} /></button></div>{children}</div>
  </dialog>;
}
function SearchInput({ value, onChange, onEnter }: { value: string; onChange: (value: string) => void; onEnter?: () => void }) {
  return <label className="store-search"><Search size={18} aria-hidden /><input type="search" aria-label="Cari aplikasi atau game" placeholder="Cari aplikasi atau game" value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') onEnter?.(); }} /></label>;
}
function AppRow({ app, onClick }: { app: AppItem; onClick: () => void }) {
  return <button className="store-app-row" onClick={onClick}><AppIcon app={app} size={56} /><span className="store-app-row-copy"><strong>{app.name}</strong><span className="store-ellipsis">{app.category} · {app.highlight}</span><span className="store-meta"><Rating value={app.rating} /> · {app.sizeMb} MB</span></span></button>;
}

export function Storefront() {
  const { apps } = useCatalog();
  const saved = useSyncExternalStore(subscribePersonal, readPersonal, () => initial);
  const [tab, setTab] = useState<Tab>('Beranda');
  const [mobileTransition, setMobileTransition] = useState<{ target: MobileTab; sequence: number } | null>(null);
  const [category, setCategory] = useState('Semua');
  const [query, setQuery] = useState('');
  const [mobileQuery, setMobileQuery] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [active, setActive] = useState('');
  const [info, setInfo] = useState('');
  const [switcher, setSwitcher] = useState(false);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [toast, setToast] = useState('');
  const timers = useRef(new Map<string, ReturnType<typeof setInterval>>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const currentTimers = timers.current;
    return () => { currentTimers.forEach(clearInterval); if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, []);
  const live = apps.filter((app) => app.status === 'Live');
  const extraCategories = [...new Set(live.map((app) => app.category))].filter((name) => !categories.some(([existing]) => name === existing));
  const displayedCategories = [...categories, ...extraCategories.map((name) => [name, Layers3] as const)];
  const filtered = live.filter((app) => (tab === 'Aplikasi' ? app.kind === 'app' : tab === 'Game' ? app.kind === 'game' : true) && (category === 'Semua' || app.category === category));
  const findApps = (term: string) => live.filter((app) => [app.name, app.developer, app.category, app.highlight, ...app.features].join(' ').toLocaleLowerCase('id').includes(term.trim().toLocaleLowerCase('id')));
  const openPanel = useCallback((next: Panel) => {
    if (!panel && document.activeElement instanceof HTMLElement) setOpener(document.activeElement);
    setPanel(next);
  }, [panel]);
  const closePanel = () => {
    setPanel(null);
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus();
      else document.getElementById('main-content')?.focus();
    });
  };
  const openSearch = (term = '') => { setMobileQuery(term); openPanel('search'); };
  const selected = live.find((app) => app.id === active);
  const account = accounts[saved.account] ?? accounts[0];
  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  };
  const openApp = useCallback((app: AppItem) => { setActive(app.id); openPanel('detail'); }, [openPanel]);
  const selectTab = (next: Tab) => { setTab(next); setCategory('Semua'); setQuery(''); };
  const selectMobileTab = (next: MobileTab) => {
    if (next !== tab) setMobileTransition((previous) => ({ target: next, sequence: (previous?.sequence ?? 0) + 1 }));
    selectTab(next);
  };
  const showInfo = (title: string) => {
    if (title === 'Notifikasi & penawaran') updatePersonal((previous) => ({ ...previous, read: true }));
    setInfo(title); openPanel('info');
  };
  const startDownload = (app: AppItem) => {
    if (timers.current.has(app.id) || saved.history.includes(app.id)) return;
    let step = 0;
    setProgress((previous) => ({ ...previous, [app.id]: 0 }));
    timers.current.set(app.id, setInterval(() => {
      const value = ++step * 25;
      setProgress((previous) => ({ ...previous, [app.id]: value }));
      if (value >= 100) {
        clearInterval(timers.current.get(app.id)); timers.current.delete(app.id);
        updatePersonal((previous) => ({ ...previous, history: previous.history.includes(app.id) ? previous.history : [app.id, ...previous.history] }));
        showToast('Simulasi unduhan selesai. Tidak ada APK yang diunduh.');
      }
    }, 350));
  };
  const download = (app: AppItem, large = false) => {
    const done = saved.history.includes(app.id);
    const percent = progress[app.id];
    return <button className={`store-download${large ? ' store-download-large' : ''}`} disabled={done || percent !== undefined} onClick={() => startDownload(app)} aria-label={done ? `${app.name}: Terinstal (simulasi)` : percent !== undefined ? `${app.name}: ${percent}%` : `Unduh ${app.name} (simulasi)`}>{done ? 'Terinstal' : percent !== undefined ? `${percent}%` : large ? 'Unduh APK' : 'Unduh'}</button>;
  };
  const listed = (ids: string[]) => ids.flatMap((id) => { const app = live.find((entry) => entry.id === id); return app ? [app] : []; });
  const rows = (items: AppItem[], empty: string) => items.length ? <div className="store-results">{items.map((app) => <AppRow key={app.id} app={app} onClick={() => openApp(app)} />)}</div> : <p className="store-empty">{empty}</p>;
  const featured = filtered.filter((app) => app.featured);
  const editor = filtered.filter((app) => app.editor);
  const popular = filtered.filter((app) => app.popular);
  const renderCatalog = () => filtered.length ? <>
    {!!featured.length && <Rail title="Sorotan katalog" mode="hero" controls>{featured.map((app) => <article className="store-hero-card" key={app.id}>
      <button className="store-hero-open" onClick={() => openApp(app)} aria-label={`Lihat ${app.name}`}><Banner app={app} label={app.highlight} /></button><div className="store-hero-footer"><AppIcon app={app} size={42} /><div className="store-hero-name"><strong className="store-ellipsis">{app.name}</strong><span className="store-meta"><span className="store-ellipsis">{app.developer}</span> · <Rating value={app.rating} /></span></div>{download(app)}</div>
    </article>)}</Rail>}
    <Rail title="Disarankan untuk Anda" mode="stack" controls>{Array.from({ length: Math.ceil(filtered.length / 3) }, (_, i) => <div key={i} className="store-stack">{filtered.slice(i * 3, i * 3 + 3).map((app) => <AppRow key={app.id} app={app} onClick={() => openApp(app)} />)}</div>)}</Rail>
    {!!editor.length && <Rail title="Pilihan Editor" mode="editor" controls>{editor.map((app) => <button className="store-editor-card" key={app.id} onClick={() => openApp(app)}><Banner app={app} /><span className="store-editor-footer"><AppIcon app={app} size={38} /><span className="store-app-row-copy"><strong>{app.name}</strong><span className="store-meta">{app.category} · <Rating value={app.rating} /></span></span></span></button>)}</Rail>}
    {!!popular.length && <Rail title="Game & Aplikasi Populer" mode="popular" controls>{popular.map((app) => <button key={app.id} className="store-popular" onClick={() => openApp(app)}><AppIcon app={app} size={104} /><strong className="store-ellipsis">{app.name}</strong><Rating value={app.rating} /></button>)}</Rail>}
  </> : <p className="store-empty">Belum ada aplikasi atau game dalam kategori ini.</p>;
  const renderInfo = () => {
    switch (info) {
      case 'Aplikasi & game mod saya': case 'Riwayat Unduhan & Patch': return rows(listed(saved.history), 'Belum ada unduhan simulasi.');
      case 'Daftar Keinginan (Wishlist)': return rows(listed(saved.wishlist), 'Simpan aplikasi dari halaman detail untuk mengisi wishlist.');
      case 'Notifikasi & penawaran': return <div className="store-info-box"><Bell size={18} /><div><strong>Katalog demo tersedia</strong><p>Jelajahi versi, fitur mod, dan alur unduhan tanpa memasang APK.</p></div></div>;
      case 'Kelola Akun ZEN MODS': return <div className="store-info-box"><span className="store-avatar">{account.initial}</span><div><strong>{account.name}</strong><p>{account.email} · Akun demo lokal.</p></div></div>;
      case 'Kebijakan Privasi': return <p>Preview menyimpan riwayat, wishlist, dan perubahan katalog di browser ini. Tidak ada akun server yang dibuat.</p>;
      case 'Persyaratan Layanan': return <p>Halaman ini hanya preview katalog. Tidak ada APK atau transaksi yang disediakan.</p>;
      default: return <p>{info} belum terhubung ke layanan produksi pada preview ini.</p>;
    }
  };
  return <div className="store-shell">
    <header className="store-header"><div className="store-wrap store-topbar">
      <button className="store-brand" onClick={() => selectTab('Beranda')}><Image src="/zen.svg" alt="" width={32} height={32} unoptimized /> ZEN MODS</button>
      <nav className="store-desktop-nav" aria-label="Navigasi utama">{desktopNav.map((name) => <button key={name} aria-current={tab === name ? 'page' : undefined} onClick={() => selectTab(name)}>{name}</button>)}</nav>
      <div className="store-top-actions"><div className="store-desktop-search"><SearchInput value={query} onChange={setQuery} onEnter={() => openSearch(query)} /></div><button className="store-icon-button store-search-trigger" aria-label="Buka pencarian" onClick={() => openSearch()}><Search size={20} /></button><button className="store-icon-button store-bell" aria-label={saved.read ? 'Notifikasi' : 'Notifikasi, 1 belum dibaca'} onClick={() => showInfo('Notifikasi & penawaran')}><Bell size={20} />{!saved.read && <span aria-hidden>1</span>}</button><button className="store-icon-button" aria-label="Buka profil" onClick={() => openPanel('profile')}><span className="store-avatar">{account.initial}</span></button></div>
    </div></header>
    <main id="main-content" tabIndex={-1} className="store-wrap store-main">
      <h1 className="sr-only">Katalog aplikasi dan game ZEN MODS</h1>
      {tab !== 'Unduhan' && <div className="store-categories no-scrollbar" aria-label="Kategori katalog">{displayedCategories.map(([name, Icon]) => <button key={name} aria-pressed={category === name} onClick={() => { if ((name === 'Game' && tab === 'Aplikasi') || (name !== 'Game' && name !== 'Semua' && tab === 'Game')) setTab('Beranda'); setCategory(name); setQuery(''); }}><Icon size={15} />{name}</button>)}</div>}
      {query.trim() ? <section className="store-section"><h2>Hasil pencarian</h2>{rows(findApps(query), 'Tidak ada hasil yang cocok.')}</section> : tab === 'Unduhan' ? <section className="store-section"><h2>Riwayat Unduhan</h2>{rows(listed(saved.history), 'Belum ada unduhan simulasi.')}</section> : renderCatalog()}
      <footer className="store-footer"><span>ZEN MODS · Preview katalog</span><button onClick={() => showInfo('Kebijakan Privasi')}>Kebijakan Privasi</button></footer>
    </main>
    <nav className="store-bottom-nav" aria-label="Navigasi bawah" data-active={tab === 'Beranda' ? 'home' : tab === 'Aplikasi' ? 'apps' : undefined}>
      <span className="store-nav-indicator" aria-hidden="true" />
      {mobileNav.map(([name, Icon]) => (
        <button key={name} aria-current={tab === name ? 'page' : undefined} aria-expanded={name === 'Telusuri' ? panel === 'search' : undefined} onClick={() => name === 'Telusuri' ? openSearch() : selectMobileTab(name)}>
          <span className="store-nav-icon" aria-hidden="true">
            {tab === name && mobileTransition?.target === name ? (
              <span className="store-nav-scene" key={mobileTransition.sequence}>
                <span className="store-nav-cube"><span /><span /><span /><span /></span>
                <Icon className="store-nav-settle" size={20} />
              </span>
            ) : <Icon size={20} />}
          </span>
          {name}
        </button>
      ))}
    </nav>
    {panel && <Dialog key={panel} panel={panel} title={panel === 'detail' ? selected?.name ?? 'Detail aplikasi' : panel === 'search' ? 'Telusuri katalog' : panel === 'profile' ? 'Profil akun' : info} close={closePanel}>
      {panel === 'detail' && (selected ? <>
        <div className="store-detail-head"><AppIcon app={selected} size={68} /><div><h2>{selected.name}</h2><p>{selected.developer}</p><small>{selected.version}</small></div><button className="store-icon-button store-bookmark" aria-label="Simpan ke wishlist" aria-pressed={saved.wishlist.includes(selected.id)} onClick={() => updatePersonal((previous) => ({ ...previous, wishlist: previous.wishlist.includes(selected.id) ? previous.wishlist.filter((id) => id !== selected.id) : [...previous.wishlist, selected.id] }))}><Bookmark size={21} fill={saved.wishlist.includes(selected.id) ? 'currentColor' : 'none'} /></button></div>
        {download(selected, true)}<p className="store-demo-note">Simulasi unduhan. Tidak ada APK yang dikirim.</p>
        <dl className="store-metrics"><div><dt>Rating</dt><dd><Rating value={selected.rating} /></dd></div><div><dt>Ukuran</dt><dd>{selected.sizeMb} MB</dd></div><div><dt>Kategori</dt><dd>{selected.category}</dd></div></dl>
        <h3>Fitur modifikasi</h3><ul className="store-features">{selected.features.map((feature, index) => <li key={`${feature}-${index}`}><Check size={17} />{feature}</li>)}</ul><h3>Tentang aplikasi</h3><p>{selected.description}</p>
      </> : <p>Mod ini tidak tersedia di katalog.</p>)}
      {panel === 'search' && <><h2>Telusuri katalog</h2><SearchInput value={mobileQuery} onChange={setMobileQuery} />{rows(findApps(mobileQuery), 'Tidak ada hasil yang cocok.')}</>}
      {panel === 'profile' && <><h2>Akun ZEN MODS</h2><div className="store-account"><span className="store-avatar">{account.initial}</span><div><strong>{account.name}</strong><p>{account.email}</p></div><button className="store-icon-button" aria-label="Ganti akun demo" aria-expanded={switcher} aria-controls="store-account-switcher" onClick={() => setSwitcher(!switcher)}><ChevronDown size={19} /></button>{switcher && <div id="store-account-switcher" className="store-switcher">{accounts.map((option, index) => <button key={option.email} onClick={() => { updatePersonal((previous) => ({ ...previous, account: index })); setSwitcher(false); }}>{option.name}<span>{option.email}</span>{saved.account === index && <Check size={16} />}</button>)}</div>}</div>
        <div className="store-profile-group store-profile-actions"><button onClick={() => showInfo('Kelola Akun ZEN MODS')}><Layers3 size={18} /> Kelola Akun ZEN MODS</button><button onClick={() => showInfo('ZEN MODS Premium')}><Sparkles size={18} /> ZEN MODS Premium</button></div>
        {profileGroups.map((group, index) => <div className="store-profile-group" key={index}>{group.map(([label, Icon]) => <button key={label} onClick={() => showInfo(label)}><Icon size={18} />{label}{label === 'Notifikasi & penawaran' && !saved.read && <small>1</small>}</button>)}</div>)}<div className="store-profile-legal"><button onClick={() => showInfo('Kebijakan Privasi')}>Kebijakan Privasi</button><button onClick={() => showInfo('Persyaratan Layanan')}>Persyaratan Layanan</button></div>
      </>}
      {panel === 'info' && <><h2>{info}</h2>{renderInfo()}</>}
      {toast && <p role="status" className="store-dialog-toast">{toast}</p>}
    </Dialog>}
    {!panel && toast && <div className="store-toast" role="status"><Download size={16} />{toast}</div>}
  </div>;
}
