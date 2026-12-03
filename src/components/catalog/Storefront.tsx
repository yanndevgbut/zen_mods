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
import type { Language, Preferences } from '@/lib/preferences';
import { ProfileSettings } from './ProfileSettings';
import { getStoreCopy, type StoreCopy } from './store-copy';

const mobileNav = [['home', House], ['apps', Grid2X2], ['search', Search]] as const;
type MobileTab = Exclude<typeof mobileNav[number][0], 'search'>;
const desktopNav = ['home', 'apps', 'games'] as const;
type Tab = typeof desktopNav[number];
type Panel = 'detail' | 'search' | 'profile' | 'account' | 'request' | 'inbox' | 'settings' | 'info';
type Account = Extract<Awaited<ReturnType<typeof getStoreAccount>>, { status: 'ready' }>['account'];

function AccountAvatar({ account, size = 30 }: { account: Account | null; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const url = account?.avatarUrl;
  return <span className="store-avatar" aria-hidden="true">{url && failed !== url
    ? <Image src={url} width={size} height={size} alt="" unoptimized referrerPolicy="no-referrer" onError={() => setFailed(url)} />
    : account ? account.initial : <UserRound size={18} />}</span>;
}

function ManageAccount({ account, back, language }: { account: Account; back: () => void; language: Language }) {
  const text = getStoreCopy(language);
  const [result, save, pending] = useActionState<ProfileResult, FormData>(saveDisplayName, { status: 'idle', message: '' });
  const [name, setName] = useState(account.displayName ?? account.name);
  return <>
    <button type="button" className="store-account-back" onClick={back}><ChevronLeft size={18} aria-hidden /> {text.back}</button>
    <h2>Kelola Akun</h2>
    <div className="store-account"><AccountAvatar account={account} size={52} /><div><strong className="store-verified-name">{account.name}{account.verifiedAdmin && <VerifiedBadge language={language} />}</strong><p>{account.email}</p></div></div>
    <form action={save} className="store-account-form">
      <label>Username <input name="displayName" value={name} onChange={(event) => setName(event.target.value)} autoComplete="nickname" maxLength={100} required /></label>
      <p>{text.usernameHint}</p>
      <button className="store-download store-download-large" disabled={pending}>{pending ? text.saving : text.saveUsername}</button>
      {result.message && <p role={result.status === 'error' ? 'alert' : 'status'}>{result.message}</p>}
    </form>
    <a className="store-account-back" href="https://myaccount.google.com/personal-info" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden /> {text.changePhoto}</a>
    <p>{text.photoHint}</p>
  </>;
}

function RequestMod({ back, siteKey, preferences }: { back: () => void; siteKey: string; preferences: Preferences }) {
  const text = getStoreCopy(preferences.language);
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
    <button type="button" className="store-account-back" onClick={back}><ChevronLeft size={18} aria-hidden /> {text.back}</button>
    <h2>Request Mod</h2>
    {result.status === 'saved' ? <p role="status">{result.message}</p> : <form action={submit} className="store-account-form">
      <label>{text.appName} <input name="appName" value={draft.appName} onChange={(event) => update('appName', event.target.value)} maxLength={160} required /></label>
      <label>{text.appLink} <input name="appUrl" type="url" value={draft.appUrl} onChange={(event) => update('appUrl', event.target.value)} placeholder="https://…" maxLength={2048} required /></label>
      <p>{text.linkHint}</p>
      <label>{text.modDetails} <textarea name="modDetails" value={draft.modDetails} onChange={(event) => update('modDetails', event.target.value)} rows={2} maxLength={1000} required /></label>
      <label>{text.description} <textarea name="description" value={draft.description} onChange={(event) => update('description', event.target.value)} rows={3} maxLength={2000} required /></label>
      {result.status === 'error' && <p role="alert">{result.message}</p>}
      <input name="cf-turnstile-response" type="hidden" value={token} />
      <Turnstile siteKey={siteKey} action="mod_request" resetKey={attempt} onToken={setToken} language={preferences.language} theme={preferences.theme} />
      <button className="store-download store-download-large" disabled={pending || (Boolean(siteKey) && !token)}>{pending ? text.sending : siteKey && !token ? text.verifying : text.sendRequest}</button>
    </form>}
  </>;
}

function VipBadge({ label }: { label: string }) {
  return <span className="store-vip-badge">{label}</span>;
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
function Rail({ title, mode, children, text, controls = false }: { title: string; mode: string; children: ReactNode; text: StoreCopy; controls?: boolean }) {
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
    <div className="store-section-head"><h2>{title}</h2>{controls && <div className="store-rail-actions"><button className="store-icon-button" aria-label={text.scrollLeft(title)} disabled={bounds.start} onClick={() => shift(-1)}><ChevronLeft size={18} /></button><button className="store-icon-button" aria-label={text.scrollRight(title)} disabled={bounds.end} onClick={() => shift(1)}><ChevronRight size={18} /></button></div>}</div>
    <div ref={track} className={`store-rail store-rail-${mode} no-scrollbar`} onScroll={controls ? refresh : undefined}>{children}</div>
  </section>;
}
function Dialog({ panel, close, children, title, closeLabel }: { panel: Panel; close: () => void; children: ReactNode; title: string; closeLabel: string }) {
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
    <div className="store-dialog-body"><div className="store-dialog-top">{panel === 'detail' && <span className="store-drag" aria-hidden onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={(event) => endDrag(event, true)} onPointerCancel={(event) => endDrag(event, false)} onLostPointerCapture={(event) => endDrag(event, false)} />} <button className="store-icon-button" aria-label={closeLabel} onClick={close}><X size={21} /></button></div>{children}</div>
  </dialog>;
}
function SearchInput({ value, onChange, onEnter, label }: { value: string; onChange: (value: string) => void; onEnter?: () => void; label: string }) {
  return <label className="store-search"><Search size={18} aria-hidden /><input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') onEnter?.(); }} /></label>;
}
function AppRow({ app, rating, onClick, language }: { app: AppItem; rating?: ModRatingSummary; onClick: () => void; language: Language }) {
  const text = getStoreCopy(language);
  return <button className="store-app-row" onClick={onClick}><AppIcon app={app} size={56} /><span className="store-app-row-copy"><strong>{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<span className="store-ellipsis">{app.category} · {app.highlight}</span><span className="store-meta"><RatingStars language={language} rating={rating} /> <span>· {app.sizeMb} MB</span></span></span></button>;
}

function findMatches(apps: AppItem[], term: string, language: Language) {
  const query = term.trim().toLocaleLowerCase(language);
  return apps.filter((app) => [app.name, app.developer, app.category, app.highlight, ...app.features].join(' ').toLocaleLowerCase(language).includes(query));
}

function MarketplaceCard({ app, rating, onClick, language }: { app: AppItem; rating?: ModRatingSummary; onClick: () => void; language: Language }) {
  const text = getStoreCopy(language);
  return <button type="button" className="store-market-card" onClick={onClick}>
    <span className="store-market-card-main"><AppIcon app={app} size={56} /><span className="store-market-card-copy">
      <strong>{app.name}</strong><span className="store-market-developer">{app.developer}</span>
      <span className="store-market-card-meta"><RatingStars language={language} rating={rating} />{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}</span>
    </span></span>
    <span className="store-market-card-footer"><span className="store-market-version">{app.version}</span><span>{app.sizeMb} MB</span></span>
  </button>;
}

export function Storefront({ apps, releases, ratings, unavailable, account, accountUnavailable, categoryNames, turnstileKey, preferences }: { preferences: Preferences; apps: AppItem[]; releases: AppReleases | null; ratings: ModRatings; unavailable: boolean; account: Account | null; accountUnavailable: boolean; categoryNames: string[]; turnstileKey: string }) {
  const { language } = preferences;
  const text = getStoreCopy(language);
  const [tab, setTab] = useState<Tab>('home');
  const [mobileTransition, setMobileTransition] = useState<{ target: MobileTab; sequence: number } | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mobileQuery, setMobileQuery] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [active, setActive] = useState('');
  const live = apps.filter((app) => app.status === 'Live');
  const displayedCategories = [...new Set([...categoryNames, ...live.map((app) => app.category)])];
  const inTab = live.filter((app) => tab === 'apps' ? app.kind === 'app' : tab === 'games' ? app.kind === 'game' : true);
  const filtered = inTab.filter((app) => category === null || app.category === category);
  const marketApps = query.trim() ? findMatches(filtered, query, language) : filtered;
  const findApps = (term: string) => findMatches(live, term, language);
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
  const download = (app: AppItem, large = false) => {
    const className = `store-download${large ? ' store-download-large' : ''}`;
    if (accountUnavailable) return <button type="button" className={className} disabled>{text.planUnavailable}</button>;
    if (app.accessPlan === 'VIP' && account?.plan !== 'VIP') return <button className={className} disabled>{text.vipOnly}</button>;
    if (!account) return <Link className={className} href="/login">{large ? text.signInDownload : text.signIn}</Link>;
    return <VersionDownload language={language} plan={account.plan} slug={app.slug} name={app.name} releases={releases?.[app.id]} className={className}>{large ? text.downloadApk : text.download}</VersionDownload>;
  };
  const rows = (items: AppItem[], empty: string) => items.length ? <div className="store-results">{items.map((app) => <AppRow language={language} key={app.id} app={app} rating={ratings[app.id]} onClick={() => openApp(app)} />)}</div> : <p className="store-empty">{empty}</p>;
  const featured = filtered.filter((app) => app.featured);
  const editor = filtered.filter((app) => app.editor);
  const popular = filtered.filter((app) => app.popular);
  const renderCatalog = () => filtered.length ? <>
    {!!featured.length && <Rail title={text.featured} text={text} mode="hero" controls>{featured.map((app) => <article className="store-hero-card" key={app.id}>
      <button className="store-hero-open" onClick={() => openApp(app)} aria-label={text.view(app.name)}><Banner app={app} /></button><div className="store-hero-footer"><AppIcon app={app} size={42} /><div className="store-hero-name"><strong className="store-ellipsis">{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<span className="store-meta"><span className="store-ellipsis">{app.developer}</span><span aria-hidden>·</span><RatingStars language={language} rating={ratings[app.id]} /></span><span className="store-meta store-ellipsis">{releases?.[app.id]?.[0]?.version ?? app.version}</span></div>{download(app)}</div>
    </article>)}</Rail>}
    <Rail title={text.explore} text={text} mode="stack" controls>{Array.from({ length: Math.ceil(filtered.length / 3) }, (_, i) => <div key={i} className="store-stack">{filtered.slice(i * 3, i * 3 + 3).map((app) => <AppRow language={language} key={app.id} app={app} rating={ratings[app.id]} onClick={() => openApp(app)} />)}</div>)}</Rail>
    {!!editor.length && <Rail title={text.editor} text={text} mode="editor" controls>{editor.map((app) => <button className="store-editor-card" key={app.id} onClick={() => openApp(app)}><Banner app={app} /><span className="store-editor-footer"><AppIcon app={app} size={38} /><span className="store-app-row-copy"><strong>{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<span className="store-meta">{app.category}<span aria-hidden>·</span><RatingStars language={language} rating={ratings[app.id]} /></span></span></span></button>)}</Rail>}
    {!!popular.length && <Rail title={text.popular} text={text} mode="popular" controls>{popular.map((app) => <button key={app.id} className="store-popular" onClick={() => openApp(app)}><AppIcon app={app} size={104} /><strong className="store-ellipsis">{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<RatingStars language={language} rating={ratings[app.id]} /></button>)}</Rail>}
  </> : <p className="store-empty">{text.noCategory}</p>;
  return <div className="store-shell">
    <header className="store-header"><div className="store-wrap store-topbar">
      <button className="store-brand" onClick={() => selectTab('home')}><Image src="/zen.svg" alt="" width={32} height={32} unoptimized /> ZEN MODS</button>
      <nav className="store-desktop-nav" aria-label={text.primaryNav}>{desktopNav.map((name) => <button key={name} aria-current={tab === name ? 'page' : undefined} onClick={() => selectTab(name)}>{text[name]}</button>)}</nav>
      <div className="store-top-actions"><div className="store-desktop-search"><SearchInput label={text.searchApps} value={query} onChange={setQuery} onEnter={() => openSearch(query)} /></div><button className="store-icon-button store-search-trigger" aria-label={text.openSearch} onClick={() => openSearch()}><Search size={20} /></button>{account && <button className="store-icon-button store-inbox-trigger" aria-label={account.unreadCount ? text.unread(account.unreadCount) : text.openInbox} onClick={() => openPanel('inbox')}><Mail size={20} aria-hidden />{Boolean(account.unreadCount) && <span className="store-inbox-count" aria-hidden>{Math.min(account.unreadCount ?? 0, 99)}{(account.unreadCount ?? 0) > 99 ? '+' : ''}</span>}</button>}<button className="store-icon-button" aria-label={text.openProfile} onClick={() => openPanel('profile')}><AccountAvatar account={account} /></button></div>
    </div></header>
    <main id="main-content" tabIndex={-1} className="store-wrap store-main">
      {accountUnavailable && <div className="store-empty"><p role="status">{text.planUnavailable}</p><button type="button" className="store-download" onClick={() => window.location.reload()}>{text.retry}</button></div>}
      {tab === 'apps' ? <header className="store-market-head"><span className="store-market-mark"><Grid2X2 size={23} aria-hidden /></span><h1>{text.allApps}</h1></header> : <h1 className="sr-only">{text.catalog}</h1>}
      {!unavailable && <div className="store-categories no-scrollbar" role="group" aria-label={text.categoryFilter}>
        <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}><Grid2X2 size={15} aria-hidden />{text.all}</button>
        {displayedCategories.map((name) => <button type="button" key={name} aria-pressed={category === name} onClick={() => setCategory(name)}><Layers3 size={15} aria-hidden />{name}</button>)}
      </div>}
      {unavailable ? <p role="status" className="store-empty">{text.catalogError}</p> : tab === 'apps' ? (
        marketApps.length ? <ul className="store-market-grid" aria-label={text.appList}>{marketApps.map((app) => <li key={app.id}><MarketplaceCard language={language} app={app} rating={ratings[app.id]} onClick={() => openApp(app)} /></li>)}</ul>
          : <p className="store-empty">{query.trim() ? text.noAppsMatch : text.noApps}</p>
      ) : query.trim() ? <section className="store-section"><h2>{text.results}</h2>{rows(findMatches(filtered, query, language), text.noResults)}</section> : renderCatalog()}
      <footer className="store-footer"><span>ZEN MODS</span><button onClick={() => openPanel('info')}>{text.privacy}</button></footer>
    </main>
    <nav className="store-bottom-nav" aria-label={text.bottomNav} data-active={tab === 'home' ? 'home' : tab === 'apps' ? 'apps' : undefined}>
      <span className="store-nav-indicator" aria-hidden="true" />
      {mobileNav.map(([name, Icon]) => (
        <button key={name} aria-current={tab === name ? 'page' : undefined} aria-expanded={name === 'search' ? panel === 'search' : undefined} onClick={() => name === 'search' ? openSearch() : selectMobileTab(name)}>
          <span className="store-nav-icon" aria-hidden="true">
            {tab === name && mobileTransition?.target === name ? (
              <span className="store-nav-scene" key={mobileTransition.sequence}>
                <span className="store-nav-cube"><span /><span /><span /><span /></span>
                <Icon className="store-nav-settle" size={20} />
              </span>
            ) : <Icon size={20} />}
          </span>
          {text[name]}
        </button>
      ))}
    </nav>
    {panel && <Dialog key={panel} panel={panel} title={panel === 'detail' ? selected?.name ?? text.appDetail : panel === 'search' ? text.searchCatalog : panel === 'profile' ? text.profile : panel === 'account' ? text.manage : panel === 'request' ? text.request : panel === 'inbox' ? text.inbox : panel === 'settings' ? text.settings : text.privacy} close={closePanel} closeLabel={text.close}>
      {panel === 'detail' && (selected ? <>
        <div className="store-detail-head"><AppIcon app={selected} size={68} /><div><h2>{selected.name}</h2><p>{selected.developer}</p><small>{latestRelease?.version ?? selected.version}{latestRelease && !latestRelease.initial ? ` · ${latestRelease.label}` : ''}</small></div></div>
        {selected.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}
        {download(selected, true)}
        <dl className="store-metrics"><div><dt>{text.rating}</dt><dd><RatingStars language={language} rating={ratings[selected.id]} /></dd></div><div><dt>{text.size}</dt><dd>{selected.sizeMb} MB</dd></div><div><dt>{text.category}</dt><dd>{selected.category}</dd></div></dl>
        <ModRating language={language} key={selected.id} appId={selected.id} rating={ratings[selected.id]} signedIn={!!account} />
        <h3>{text.features}</h3><ul className="store-features">{selected.features.map((feature, index) => <li key={`${feature}-${index}`}><Check size={17} />{feature}</li>)}</ul><h3>{text.aboutApp}</h3><p className="store-description">{selected.description}</p>
      </> : <p>{text.modUnavailable}</p>)}
      {panel === 'search' && <><h2>{text.searchCatalog}</h2><SearchInput label={text.searchApps} value={mobileQuery} onChange={setMobileQuery} />{rows(findApps(mobileQuery), unavailable ? text.catalogError : text.noResults)}</>}
      {panel === 'profile' && <>
        <h2>{text.account}</h2>
        {account ? <div className="store-account"><AccountAvatar account={account} size={52} /><div><strong className="store-verified-name">{account.name}{account.verifiedAdmin && <VerifiedBadge language={language} />}</strong><p>{account.email} · {text.plan} {account.plan}</p></div></div>
          : accountUnavailable ? <p role="status" className="store-empty">{text.planUnavailable}</p>
          : <Link href="/login" className="store-download store-download-large inline-flex items-center justify-center gap-2"><LogIn size={18} aria-hidden /> {text.googleSignIn}</Link>}
        <div className="store-profile-group">
          {account && <>
            <button type="button" onClick={() => openPanel('account')}><Settings size={18} aria-hidden /> {text.manage}</button>
            <button type="button" onClick={() => openPanel('request')}><MessageSquare size={18} aria-hidden /> {text.request}</button>
          </>}
          <button type="button" onClick={() => openPanel('settings')}><Settings size={18} aria-hidden /> {text.settings}</button>
        </div>
        {account && <>
          {account.plan === 'VIP' && <Link href="/vip" prefetch={false} className="store-vip-card"><Crown size={24} aria-hidden /><span><strong>{text.vipDashboard}</strong><span>{text.vipHint}</span></span><ChevronRight size={18} aria-hidden /></Link>}
          <form action="/auth/logout" method="post"><button className="store-download store-download-large inline-flex items-center justify-center gap-2"><LogOut size={18} aria-hidden /> {text.signOut}</button></form>
        </>}
        <div className="store-profile-legal"><button onClick={() => openPanel('info')}>{text.privacy}</button></div>
      </>}
      {panel === 'settings' && <ProfileSettings preferences={preferences} back={() => openPanel('profile')} />}
      {panel === 'account' && account && <ManageAccount language={language} account={account} back={() => openPanel('profile')} />}
      {panel === 'request' && account && <RequestMod preferences={preferences} siteKey={turnstileKey} back={() => openPanel('profile')} />}
      {panel === 'inbox' && account && <Inbox language={language} />}
      {panel === 'info' && <><h2>{text.privacy}</h2><p>{text.privacyText}</p></>}
    </Dialog>}
  </div>;
}
