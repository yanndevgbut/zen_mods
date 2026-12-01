'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useActionState, useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Check, Crown, ChevronLeft, ChevronRight, ExternalLink, Grid2X2, House, Layers3, LogIn, LogOut, Mail, MessageSquare, Search, Settings, UserRound, X } from 'lucide-react';
import { saveDisplayName, submitModRequest, type ProfileResult } from '@/app/(store)/actions';
import type { getStoreAccount } from '@/lib/supabase/auth';
import type { ModRatings, ModRatingSummary } from '@/lib/supabase/mod-ratings';
import { ModRating, RatingStars } from './ModRating';
import type { AppItem } from '@/types/app';
import type { AppReleases } from '@/types/app-release';
import { VersionDownload } from './VersionDownload';
import { Inbox } from './Inbox';
import { VerifiedBadge } from './VerifiedBadge';
import { Turnstile } from '@/components/Turnstile';

const mobileNav = [['Beranda', House], ['Aplikasi', Grid2X2], ['Telusuri', Search]] as const;
type MobileTab = Exclude<typeof mobileNav[number][0], 'Telusuri'>;
const desktopNav = ['Beranda', 'Aplikasi', 'Game'] as const;
type Tab = typeof desktopNav[number];
type Panel = 'detail' | 'search' | 'profile' | 'account' | 'request' | 'inbox' | 'info';
type Account = NonNullable<Awaited<ReturnType<typeof getStoreAccount>>>;

function AccountAvatar({ account, size = 30 }: { account: Account | null; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const url = account?.avatarUrl;
  return <span className="store-avatar" aria-hidden="true">{url && failed !== url
    ? <Image src={url} width={size} height={size} alt="" unoptimized referrerPolicy="no-referrer" onError={() => setFailed(url)} />
    : account ? account.initial : <UserRound size={18} />}</span>;
}

function ManageAccount({ account, back }: { account: Account; back: () => void }) {
  const [result, save, pending] = useActionState<ProfileResult, FormData>(saveDisplayName, { status: 'idle', message: '' });
  const [name, setName] = useState(account.displayName ?? account.name);
  return <>
    <button type="button" className="store-account-back" onClick={back}><ChevronLeft size={18} aria-hidden /> Kembali ke profil</button>
    <h2>Kelola Akun</h2>
    <div className="store-account"><AccountAvatar account={account} size={52} /><div><strong className="store-verified-name">{account.name}{account.verifiedAdmin && <VerifiedBadge />}</strong><p>{account.email}</p></div></div>
    <form action={save} className="store-account-form">
      <label>Username <input name="displayName" value={name} onChange={(event) => setName(event.target.value)} autoComplete="nickname" maxLength={100} required /></label>
      <p>Nama tampilan di ZEN MODS. Tidak mengubah akun Google.</p>
      <button className="store-download store-download-large" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan username'}</button>
      {result.message && <p role={result.status === 'error' ? 'alert' : 'status'}>{result.message}</p>}
    </form>
    <a className="store-account-back" href="https://myaccount.google.com/personal-info" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden /> Ganti Foto Profil di Google (tab baru)</a>
    <p>Pilih akun Google yang dipakai untuk login. Setelah mengganti foto, keluar lalu masuk kembali untuk memuat foto terbaru.</p>
  </>;
}

function RequestMod({ back, siteKey }: { back: () => void; siteKey: string }) {
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState('');
  const [result, submit, pending] = useActionState<ProfileResult, FormData>(async (previous, data) => {
    try {
      return await submitModRequest(previous, data);
    } finally {
      setToken('');
      setAttempt((current) => current + 1);
    }
  }, { status: 'idle', message: '' });
  const [draft, setDraft] = useState({ appName: '', appUrl: '', modDetails: '', description: '' });
  const update = (field: keyof typeof draft, value: string) => setDraft((previous) => ({ ...previous, [field]: value }));
  return <>
    <button type="button" className="store-account-back" onClick={back}><ChevronLeft size={18} aria-hidden /> Kembali ke profil</button>
    <h2>Request Mod</h2>
    {result.status === 'saved' ? <p role="status">{result.message}</p> : <form action={submit} className="store-account-form">
      <label>Nama aplikasi <input name="appName" value={draft.appName} onChange={(event) => update('appName', event.target.value)} maxLength={160} required /></label>
      <label>Link aplikasi <input name="appUrl" type="url" value={draft.appUrl} onChange={(event) => update('appUrl', event.target.value)} placeholder="https://…" maxLength={2048} required /></label>
      <p>Gunakan link HTTPS dari Play Store atau situs aplikasi yang ditemukan lewat Google.</p>
      <label>Bagian yang ingin dimodifikasi <textarea name="modDetails" value={draft.modDetails} onChange={(event) => update('modDetails', event.target.value)} rows={2} maxLength={1000} required /></label>
      <label>Deskripsi <textarea name="description" value={draft.description} onChange={(event) => update('description', event.target.value)} rows={3} maxLength={2000} required /></label>
      {result.status === 'error' && <p role="alert">{result.message}</p>}
      <input name="cf-turnstile-response" type="hidden" value={token} />
      <Turnstile siteKey={siteKey} action="mod_request" resetKey={attempt} onToken={setToken} />
      <button className="store-download store-download-large" disabled={pending || (Boolean(siteKey) && !token)}>{pending ? 'Mengirim…' : siteKey && !token ? 'Menunggu verifikasi…' : 'Kirim request'}</button>
    </form>}
  </>;
}

function VipBadge() {
  return <span className="store-vip-badge">Khusus VIP</span>;
}

function AppIcon({ app, size }: { app: AppItem; size: number }) {
  const [failed, setFailed] = useState('');
  return app.icon && failed !== app.icon
    ? <Image className="store-app-icon" src={app.icon} alt="" width={size} height={size} unoptimized onError={() => setFailed(app.icon)} />
    : <span className="store-app-icon store-placeholder" style={{ width: size, height: size }}><Layers3 size={size * .4} /></span>;
}
function Banner({ app }: { app: AppItem }) {
  const [failed, setFailed] = useState('');
  return <span className="store-banner">{app.banner && failed !== app.banner
    ? <Image src={app.banner} alt="" fill sizes="(max-width: 767px) 88vw, 480px" unoptimized onError={() => setFailed(app.banner)} />
    : <span className="store-banner-fallback"><Layers3 size={42} /></span>}</span>;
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
  const drag = useRef<{ id: number; start: number } | null>(null);

  function startDrag(event: PointerEvent<HTMLSpanElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, start: event.clientY };
    ref.current?.setAttribute('data-dragging', '');
  }

  function moveDrag(event: PointerEvent<HTMLSpanElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    ref.current?.style.setProperty('--detail-drag-y', `${Math.max(0, event.clientY - current.start)}px`);
  }

  function endDrag(event: PointerEvent<HTMLSpanElement>, released: boolean) {
    const current = drag.current;
    const dialog = ref.current;
    if (!current || current.id !== event.pointerId || !dialog) return;
    drag.current = null;
    if (released && event.clientY - current.start >= 96) {
      close();
      return;
    }
    dialog.removeAttribute('data-dragging');
    dialog.style.removeProperty('--detail-drag-y');
  }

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
    <div className="store-dialog-body"><div className="store-dialog-top">{panel === 'detail' && <span className="store-drag" aria-hidden onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={(event) => endDrag(event, true)} onPointerCancel={(event) => endDrag(event, false)} onLostPointerCapture={(event) => endDrag(event, false)} />} <button className="store-icon-button" aria-label="Tutup" onClick={close}><X size={21} /></button></div>{children}</div>
  </dialog>;
}
function SearchInput({ value, onChange, onEnter }: { value: string; onChange: (value: string) => void; onEnter?: () => void }) {
  return <label className="store-search"><Search size={18} aria-hidden /><input type="search" aria-label="Cari aplikasi atau game" placeholder="Cari aplikasi atau game" value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') onEnter?.(); }} /></label>;
}
function AppRow({ app, rating, onClick }: { app: AppItem; rating?: ModRatingSummary; onClick: () => void }) {
  return <button className="store-app-row" onClick={onClick}><AppIcon app={app} size={56} /><span className="store-app-row-copy"><strong>{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge />}<span className="store-ellipsis">{app.category} · {app.highlight}</span><span className="store-meta"><RatingStars rating={rating} /> <span>· {app.sizeMb} MB</span></span></span></button>;
}

function findMatches(apps: AppItem[], term: string) {
  const query = term.trim().toLocaleLowerCase('id');
  return apps.filter((app) => [app.name, app.developer, app.category, app.highlight, ...app.features].join(' ').toLocaleLowerCase('id').includes(query));
}

function MarketplaceCard({ app, rating, onClick }: { app: AppItem; rating?: ModRatingSummary; onClick: () => void }) {
  return <button type="button" className="store-market-card" onClick={onClick}>
    <span className="store-market-card-main"><AppIcon app={app} size={56} /><span className="store-market-card-copy">
      <strong>{app.name}</strong><span className="store-market-developer">{app.developer}</span>
      <span className="store-market-card-meta"><RatingStars rating={rating} />{app.accessPlan === 'VIP' && <VipBadge />}</span>
    </span></span>
    <span className="store-market-card-footer"><span className="store-market-version">{app.version}</span><span>{app.sizeMb} MB</span></span>
  </button>;
}

export function Storefront({ apps, releases, ratings, unavailable, account, categoryNames, turnstileKey }: { apps: AppItem[]; releases: AppReleases | null; ratings: ModRatings; unavailable: boolean; account: Account | null; categoryNames: string[]; turnstileKey: string }) {
  const [tab, setTab] = useState<Tab>('Beranda');
  const [mobileTransition, setMobileTransition] = useState<{ target: MobileTab; sequence: number } | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mobileQuery, setMobileQuery] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [active, setActive] = useState('');
  const [info, setInfo] = useState('');
  const live = apps.filter((app) => app.status === 'Live');
  const displayedCategories = [...new Set([...categoryNames, ...live.map((app) => app.category)])];
  const inTab = live.filter((app) => tab === 'Aplikasi' ? app.kind === 'app' : tab === 'Game' ? app.kind === 'game' : true);
  const filtered = inTab.filter((app) => category === null || app.category === category);
  const marketApps = query.trim() ? findMatches(filtered, query) : filtered;
  const findApps = (term: string) => findMatches(live, term);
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
  const latestRelease = selected ? releases?.[selected.id]?.[0] : undefined;
  const openApp = useCallback((app: AppItem) => { setActive(app.id); openPanel('detail'); }, [openPanel]);
  const selectTab = (next: Tab) => { setTab(next); setCategory(null); setQuery(''); };
  const selectMobileTab = (next: MobileTab) => {
    if (next !== tab) setMobileTransition((previous) => ({ target: next, sequence: (previous?.sequence ?? 0) + 1 }));
    selectTab(next);
  };
  const showInfo = (title: string) => { setInfo(title); openPanel('info'); };
  const download = (app: AppItem, large = false) => {
    const className = `store-download${large ? ' store-download-large' : ''}`;
    if (app.accessPlan === 'VIP' && account?.plan !== 'VIP') return <button className={className} disabled>Khusus VIP</button>;
    if (!account) return <Link className={className} href="/login">Masuk{large ? ' untuk mengunduh' : ''}</Link>;
    return <VersionDownload slug={app.slug} name={app.name} releases={releases?.[app.id]} className={className}>{large ? 'Unduh APK' : 'Unduh'}</VersionDownload>;
  };
  const rows = (items: AppItem[], empty: string) => items.length ? <div className="store-results">{items.map((app) => <AppRow key={app.id} app={app} rating={ratings[app.id]} onClick={() => openApp(app)} />)}</div> : <p className="store-empty">{empty}</p>;
  const featured = filtered.filter((app) => app.featured);
  const editor = filtered.filter((app) => app.editor);
  const popular = filtered.filter((app) => app.popular);
  const renderCatalog = () => filtered.length ? <>
    {!!featured.length && <Rail title="Sorotan katalog" mode="hero" controls>{featured.map((app) => <article className="store-hero-card" key={app.id}>
      <button className="store-hero-open" onClick={() => openApp(app)} aria-label={`Lihat ${app.name}`}><Banner app={app} /></button><div className="store-hero-footer"><AppIcon app={app} size={42} /><div className="store-hero-name"><strong className="store-ellipsis">{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge />}<span className="store-meta"><span className="store-ellipsis">{app.developer}</span><span aria-hidden>·</span><RatingStars rating={ratings[app.id]} /></span><span className="store-meta store-ellipsis">{releases?.[app.id]?.[0]?.version ?? app.version}</span></div>{download(app)}</div>
    </article>)}</Rail>}
    <Rail title="Jelajahi katalog" mode="stack" controls>{Array.from({ length: Math.ceil(filtered.length / 3) }, (_, i) => <div key={i} className="store-stack">{filtered.slice(i * 3, i * 3 + 3).map((app) => <AppRow key={app.id} app={app} rating={ratings[app.id]} onClick={() => openApp(app)} />)}</div>)}</Rail>
    {!!editor.length && <Rail title="Pilihan Editor" mode="editor" controls>{editor.map((app) => <button className="store-editor-card" key={app.id} onClick={() => openApp(app)}><Banner app={app} /><span className="store-editor-footer"><AppIcon app={app} size={38} /><span className="store-app-row-copy"><strong>{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge />}<span className="store-meta">{app.category}<span aria-hidden>·</span><RatingStars rating={ratings[app.id]} /></span></span></span></button>)}</Rail>}
    {!!popular.length && <Rail title="Game & Aplikasi Populer" mode="popular" controls>{popular.map((app) => <button key={app.id} className="store-popular" onClick={() => openApp(app)}><AppIcon app={app} size={104} /><strong className="store-ellipsis">{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge />}<RatingStars rating={ratings[app.id]} /></button>)}</Rail>}
  </> : <p className="store-empty">Belum ada aplikasi atau game dalam kategori ini.</p>;
  return <div className="store-shell">
    <header className="store-header"><div className="store-wrap store-topbar">
      <button className="store-brand" onClick={() => selectTab('Beranda')}><Image src="/zen.svg" alt="" width={32} height={32} unoptimized /> ZEN MODS</button>
      <nav className="store-desktop-nav" aria-label="Navigasi utama">{desktopNav.map((name) => <button key={name} aria-current={tab === name ? 'page' : undefined} onClick={() => selectTab(name)}>{name}</button>)}</nav>
      <div className="store-top-actions"><div className="store-desktop-search"><SearchInput value={query} onChange={setQuery} onEnter={() => openSearch(query)} /></div><button className="store-icon-button store-search-trigger" aria-label="Buka pencarian" onClick={() => openSearch()}><Search size={20} /></button>{account && <button className="store-icon-button store-inbox-trigger" aria-label={account.unreadCount ? `Inbox, ${account.unreadCount} pesan belum dibaca` : 'Buka Inbox'} onClick={() => openPanel('inbox')}><Mail size={20} aria-hidden />{Boolean(account.unreadCount) && <span className="store-inbox-count" aria-hidden>{Math.min(account.unreadCount ?? 0, 99)}{(account.unreadCount ?? 0) > 99 ? '+' : ''}</span>}</button>}<button className="store-icon-button" aria-label="Buka profil" onClick={() => openPanel('profile')}><AccountAvatar account={account} /></button></div>
    </div></header>
    <main id="main-content" tabIndex={-1} className="store-wrap store-main">
      {tab === 'Aplikasi' ? <header className="store-market-head"><span className="store-market-mark"><Grid2X2 size={23} aria-hidden /></span><h1>Semua Aplikasi</h1></header> : <h1 className="sr-only">Katalog aplikasi dan game ZEN MODS</h1>}
      {!unavailable && <div className="store-categories no-scrollbar" role="group" aria-label="Filter kategori katalog">
        <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}><Grid2X2 size={15} aria-hidden />Semua</button>
        {displayedCategories.map((name) => <button type="button" key={name} aria-pressed={category === name} onClick={() => setCategory(name)}><Layers3 size={15} aria-hidden />{name}</button>)}
      </div>}
      {unavailable ? <p role="status" className="store-empty">Katalog belum dapat dimuat. Coba lagi nanti.</p> : tab === 'Aplikasi' ? (
        marketApps.length ? <ul className="store-market-grid" aria-label="Daftar aplikasi">{marketApps.map((app) => <li key={app.id}><MarketplaceCard app={app} rating={ratings[app.id]} onClick={() => openApp(app)} /></li>)}</ul>
          : <p className="store-empty">{query.trim() ? 'Tidak ada aplikasi yang cocok dengan pencarian.' : 'Belum ada aplikasi dalam pilihan ini.'}</p>
      ) : query.trim() ? <section className="store-section"><h2>Hasil pencarian</h2>{rows(findMatches(filtered, query), 'Tidak ada hasil yang cocok.')}</section> : renderCatalog()}
      <footer className="store-footer"><span>ZEN MODS</span><button onClick={() => showInfo('Kebijakan Privasi')}>Kebijakan Privasi</button></footer>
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
    {panel && <Dialog key={panel} panel={panel} title={panel === 'detail' ? selected?.name ?? 'Detail aplikasi' : panel === 'search' ? 'Telusuri katalog' : panel === 'profile' ? 'Profil akun' : panel === 'account' ? 'Kelola Akun' : panel === 'request' ? 'Request Mod' : panel === 'inbox' ? 'Inbox' : info} close={closePanel}>
      {panel === 'detail' && (selected ? <>
        <div className="store-detail-head"><AppIcon app={selected} size={68} /><div><h2>{selected.name}</h2><p>{selected.developer}</p><small>{latestRelease?.version ?? selected.version}{latestRelease && !latestRelease.initial ? ` · ${latestRelease.label}` : ''}</small></div></div>
        {selected.accessPlan === 'VIP' && <VipBadge />}
        {download(selected, true)}
        <dl className="store-metrics"><div><dt>Rating</dt><dd><RatingStars rating={ratings[selected.id]} /></dd></div><div><dt>Ukuran</dt><dd>{selected.sizeMb} MB</dd></div><div><dt>Kategori</dt><dd>{selected.category}</dd></div></dl>
        <ModRating key={selected.id} appId={selected.id} rating={ratings[selected.id]} signedIn={!!account} />
        <h3>Fitur modifikasi</h3><ul className="store-features">{selected.features.map((feature, index) => <li key={`${feature}-${index}`}><Check size={17} />{feature}</li>)}</ul><h3>Tentang aplikasi</h3><p className="store-description">{selected.description}</p>
      </> : <p>Mod ini tidak tersedia di katalog.</p>)}
      {panel === 'search' && <><h2>Telusuri katalog</h2><SearchInput value={mobileQuery} onChange={setMobileQuery} />{rows(findApps(mobileQuery), unavailable ? 'Katalog belum dapat dimuat.' : 'Tidak ada hasil yang cocok.')}</>}
      {panel === 'profile' && <>
        <h2>Akun ZEN MODS</h2>
        {account ? <>
          <div className="store-account"><AccountAvatar account={account} size={52} /><div><strong className="store-verified-name">{account.name}{account.verifiedAdmin && <VerifiedBadge />}</strong><p>{account.email} · Paket {account.plan}</p></div></div>
          <div className="store-profile-group"><button type="button" onClick={() => openPanel('account')}><Settings size={18} aria-hidden /> Kelola Akun</button><button type="button" onClick={() => openPanel('request')}><MessageSquare size={18} aria-hidden /> Request Mod</button></div>
          {account.plan === 'VIP' && <Link href="/vip" prefetch={false} className="store-vip-card"><Crown size={24} aria-hidden /><span><strong>Dashboard VIP</strong><span>Paket aktif dan aplikasi khusus VIP</span></span><ChevronRight size={18} aria-hidden /></Link>}
          <form action="/auth/logout" method="post"><button className="store-download store-download-large inline-flex items-center justify-center gap-2"><LogOut size={18} aria-hidden /> Keluar</button></form>
        </> : <Link href="/login" className="store-download store-download-large inline-flex items-center justify-center gap-2"><LogIn size={18} aria-hidden /> Masuk dengan Google</Link>}
        <div className="store-profile-legal"><button onClick={() => showInfo('Kebijakan Privasi')}>Kebijakan Privasi</button></div>
      </>}
      {panel === 'account' && account && <ManageAccount account={account} back={() => openPanel('profile')} />}
      {panel === 'request' && account && <RequestMod siteKey={turnstileKey} back={() => openPanel('profile')} />}
      {panel === 'inbox' && account && <Inbox />}
      {panel === 'info' && <><h2>{info}</h2><p>Jika masuk dengan Google, ZEN MODS menggunakan identitas akun untuk autentikasi dan menyimpan profil di Supabase. Katalog bisa dibuka tanpa masuk.</p></>}
    </Dialog>}
  </div>;
}
