'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useActionState, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Crown, ChevronLeft, ChevronRight, Grid2X2, House, Layers3, LogIn, LogOut, Mail, MessageSquare, Package, Pencil, Search, Settings, X } from 'lucide-react';
import { CatalogAppLink } from './CatalogAppLink';
import { FeaturedRail } from './FeaturedRail';
import { AccountAvatar, type StoreAccount } from './AccountAvatar';
import { saveDisplayName, type ProfileResult } from '@/app/(store)/actions';
import type { ModRatings, ModRatingSummary } from '@/lib/supabase/mod-ratings';
import { RatingStars } from './ModRating';
import { AppDownload, AppIcon, VipBadge } from './AppControls';
import type { AppItem } from '@/types/app';
import type { AppReleases } from '@/types/app-release';
import { Inbox } from './Inbox';
import { VerifiedBadge } from './VerifiedBadge';
import type { Language, Preferences } from '@/lib/preferences';
import { ProfileSettings } from './ProfileSettings';
import { VipPromoPopup } from './VipPromoPopup';
import { getStoreCopy, type StoreCopy } from './store-copy';

const mobileNav = [['home', House], ['apps', Grid2X2], ['products', Package], ['pricing', Crown]] as const;
type MobileTab = Exclude<typeof mobileNav[number][0], 'products' | 'pricing'>;
const desktopNav = ['home', 'apps', 'games', 'products'] as const;
type Tab = typeof desktopNav[number];
type Panel = 'search' | 'profile' | 'account' | 'inbox' | 'settings' | 'info';

function ProfileIdentity({ account, language }: { account: StoreAccount; language: Language }) {
  const text = getStoreCopy(language);
  return <div className="store-account store-profile-identity">
    <div className="store-profile-avatar">
      <AccountAvatar account={account} size={64} />
      <a className="store-photo-edit" href="https://myaccount.google.com/personal-info" target="_blank" rel="noopener noreferrer" aria-label={text.changePhoto} title={text.changePhoto}>
        <Pencil size={14} aria-hidden />
      </a>
    </div>
    <div className="store-profile-identity-text">
      <strong className="store-verified-name"><bdi>{account.name}</bdi>{account.verifiedAdmin && <VerifiedBadge language={language} />}</strong>
      {account.email && <p>{account.email}</p>}
      <span className="store-profile-plan">{text.plan} {account.plan}</span>
    </div>
  </div>;
}

function ManageAccount({ account, back, language }: { account: StoreAccount; back: () => void; language: Language }) {
  const text = getStoreCopy(language);
  const [result, save, pending] = useActionState<ProfileResult, FormData>(saveDisplayName, { status: 'idle', message: '' });
  const [name, setName] = useState(account.displayName ?? account.name);
  return <>
    <button type="button" className="store-account-back" onClick={back}><ChevronLeft size={18} aria-hidden /> {text.back}</button>
    <h2>{text.manage}</h2>
    <ProfileIdentity account={account} language={language} />
    <p>{text.photoHint}</p>
    <form action={save} className="store-account-form">
      <label>Username <input name="displayName" value={name} onChange={(event) => setName(event.target.value)} autoComplete="nickname" maxLength={100} required /></label>
      <p>{text.usernameHint}</p>
      <button className="store-download store-download-large" disabled={pending}>{pending ? text.saving : text.saveUsername}</button>
      {result.message && <p role={result.status === 'error' ? 'alert' : 'status'}>{result.message}</p>}
    </form>
  </>;
}

function Banner({ app }: { app: AppItem }) {
  const [failed, setFailed] = useState('');
  return <span className="store-banner">{app.banner && failed !== app.banner
    ? <Image src={app.banner} alt={`${app.name} banner`} fill sizes="(max-width: 767px) 88vw, 480px" unoptimized onError={() => setFailed(app.banner)} />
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
    <div className="store-dialog-body"><div className="store-dialog-top"><button className="store-icon-button" aria-label={closeLabel} onClick={close}><X size={21} /></button></div>{children}</div>
  </dialog>;
}
function SearchInput({ value, onChange, onEnter, label }: { value: string; onChange: (value: string) => void; onEnter?: () => void; label: string }) {
  return <label className="store-search"><Search size={18} aria-hidden /><input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') onEnter?.(); }} /></label>;
}
function AppRow({ app, rating, language }: { app: AppItem; rating?: ModRatingSummary; language: Language }) {
  const text = getStoreCopy(language);
  return <CatalogAppLink className="store-app-row" slug={app.slug} language={language}><AppIcon app={app} size={56} /><span className="store-app-row-copy"><strong>{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<span className="store-ellipsis">{app.category} · {app.highlight}</span><span className="store-meta"><RatingStars language={language} rating={rating} /> <span>· {app.sizeMb} MB</span></span></span></CatalogAppLink>;
}

function findMatches(apps: AppItem[], term: string, language: Language) {
  const query = term.trim().toLocaleLowerCase(language);
  return apps.filter((app) => [app.name, app.developer, app.category, app.highlight, ...app.features].join(' ').toLocaleLowerCase(language).includes(query));
}

function MarketplaceCard({ app, rating, language }: { app: AppItem; rating?: ModRatingSummary; language: Language }) {
  const text = getStoreCopy(language);
  return <CatalogAppLink className="store-market-card" slug={app.slug} language={language}>
    <span className="store-market-card-main"><AppIcon app={app} size={56} /><span className="store-market-card-copy">
      <strong>{app.name}</strong><span className="store-market-developer">{app.developer}</span>
      <span className="store-market-card-meta"><RatingStars language={language} rating={rating} />{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}</span>
    </span></span>
    <span className="store-market-card-footer"><span className="store-market-version">{app.version}</span><span>{app.sizeMb} MB</span></span>
  </CatalogAppLink>;
}

export function Storefront({ apps, releases, ratings, unavailable, account, accountUnavailable, categoryNames, preferences }: { preferences: Preferences; apps: AppItem[]; releases: AppReleases | null; ratings: ModRatings; unavailable: boolean; account: StoreAccount | null; accountUnavailable: boolean; categoryNames: string[] }) {
  const { language } = preferences;
  const text = getStoreCopy(language);
  const [tab, setTab] = useState<Tab>('home');
  const [mobileTransition, setMobileTransition] = useState<{ target: MobileTab; sequence: number } | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mobileQuery, setMobileQuery] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const live = apps.filter((app) => app.status === 'Live');
  const displayedCategories = [...new Set([...categoryNames, ...live.map((app) => app.category)])];
  const inTab = live.filter((app) => tab === 'apps' ? app.kind === 'app' : tab === 'games' ? app.kind === 'game' : true);
  const filtered = inTab.filter((app) => category === null || app.category === category);
  const marketApps = query.trim() ? findMatches(filtered, query, language) : filtered;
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
  const selectTab = (next: Tab) => { setTab(next); setCategory(null); setQuery(''); };
  const selectMobileTab = (next: MobileTab) => {
    if (next !== tab) setMobileTransition((previous) => ({ target: next, sequence: (previous?.sequence ?? 0) + 1 }));
    selectTab(next);
  };
  const rows = (items: AppItem[], empty: string) => items.length ? <div className="store-results">{items.map((app) => <AppRow language={language} key={app.id} app={app} rating={ratings[app.id]} />)}</div> : <p className="store-empty">{empty}</p>;
  const featured = filtered.filter((app) => app.featured);
  const editor = filtered.filter((app) => app.editor);
  const popular = filtered.filter((app) => app.popular);
  const renderCatalog = () => filtered.length ? <>
    {!!featured.length && <FeaturedRail key={JSON.stringify(featured.map(({ id }) => id))} text={text} autoplay={preferences.featuredAutoplay} blocked={panel !== null} cards={featured.map((app) => <article className="store-hero-card" key={app.id}>
      <CatalogAppLink className="store-hero-open" slug={app.slug} language={language} label={text.view(app.name)}><Banner app={app} /></CatalogAppLink><div className="store-hero-footer"><AppIcon app={app} size={42} /><div className="store-hero-name"><strong className="store-ellipsis">{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<span className="store-meta"><span className="store-ellipsis">{app.developer}</span><span aria-hidden>·</span><RatingStars language={language} rating={ratings[app.id]} /></span><span className="store-meta store-ellipsis">{releases?.[app.id]?.[0]?.version ?? app.version}</span></div><AppDownload app={app} language={language} plan={account?.plan ?? null} accountUnavailable={accountUnavailable} releases={releases?.[app.id]} /></div>
    </article>)} />}
    <Rail title={text.explore} text={text} mode="stack" controls>{Array.from({ length: Math.ceil(filtered.length / 3) }, (_, i) => <div key={i} className="store-stack">{filtered.slice(i * 3, i * 3 + 3).map((app) => <AppRow language={language} key={app.id} app={app} rating={ratings[app.id]} />)}</div>)}</Rail>
    {!!editor.length && <Rail title={text.editor} text={text} mode="editor" controls>{editor.map((app) => <CatalogAppLink className="store-editor-card" key={app.id} slug={app.slug} language={language}><Banner app={app} /><span className="store-editor-footer"><AppIcon app={app} size={38} /><span className="store-app-row-copy"><strong>{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<span className="store-meta">{app.category}<span aria-hidden>·</span><RatingStars language={language} rating={ratings[app.id]} /></span></span></span></CatalogAppLink>)}</Rail>}
    {!!popular.length && <Rail title={text.popular} text={text} mode="popular" controls>{popular.map((app) => <CatalogAppLink key={app.id} className="store-popular" slug={app.slug} language={language}><AppIcon app={app} size={104} /><strong className="store-ellipsis">{app.name}</strong>{app.accessPlan === 'VIP' && <VipBadge label={text.vipOnly} />}<RatingStars language={language} rating={ratings[app.id]} /></CatalogAppLink>)}</Rail>}
  </> : <p className="store-empty">{text.noCategory}</p>;
  return <div className="store-shell">
    <header className="store-header"><div className="store-wrap store-topbar">
      <button className="store-brand" onClick={() => selectTab('home')}><Image src="/zen.svg" alt="" width={32} height={32} unoptimized /> ZEN MODS</button>
      <nav className="store-desktop-nav" aria-label={text.primaryNav}>{desktopNav.map((name) => <button key={name} aria-current={tab === name ? 'page' : undefined} onClick={() => selectTab(name)}>{text[name]}</button>)}</nav>
      <div className="store-top-actions"><div className="store-desktop-search"><SearchInput label={text.searchApps} value={query} onChange={setQuery} onEnter={() => setQuery(query)} /></div><button className="store-icon-button store-search-trigger" aria-label={text.openSearch} onClick={() => openSearch()}><Search size={20} /></button>{account && <button className="store-icon-button store-inbox-trigger" aria-label={account.unreadCount ? text.unread(account.unreadCount) : text.openInbox} onClick={() => openPanel('inbox')}><Mail size={20} aria-hidden />{Boolean(account.unreadCount) && <span className="store-inbox-count" aria-hidden>{Math.min(account.unreadCount ?? 0, 99)}{(account.unreadCount ?? 0) > 99 ? '+' : ''}</span>}</button>}<button className="store-icon-button" aria-label={text.openProfile} onClick={() => openPanel('profile')}><AccountAvatar account={account} /></button></div>
    </div></header>
    <main id="main-content" tabIndex={-1} className="store-wrap store-main">
      {accountUnavailable && <div className="store-empty"><p role="status">{text.planUnavailable}</p><button type="button" className="store-download" onClick={() => window.location.reload()}>{text.retry}</button></div>}
      {tab === 'apps' ? <header className="store-market-head"><span className="store-market-mark"><Grid2X2 size={23} aria-hidden /></span><h1>{text.allApps}</h1></header> : <h1 className="sr-only">{text.catalog}</h1>}
      {!unavailable && <div className="store-categories no-scrollbar" role="group" aria-label={text.categoryFilter}>
        <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}><Grid2X2 size={15} aria-hidden />{text.all}</button>
        {displayedCategories.map((name) => <button type="button" key={name} aria-pressed={category === name} onClick={() => setCategory(name)}><Layers3 size={15} aria-hidden />{name}</button>)}
      </div>}
      {unavailable ? <p role="status" className="store-empty">{text.catalogError}</p> : tab === 'apps' ? (
        marketApps.length ? <ul className="store-market-grid" aria-label={text.appList}>{marketApps.map((app) => <li key={app.id}><MarketplaceCard language={language} app={app} rating={ratings[app.id]} /></li>)}</ul>
          : <p className="store-empty">{query.trim() ? text.noAppsMatch : text.noApps}</p>
      ) : query.trim() ? <section className="store-section"><h2>{text.results}</h2>{rows(findMatches(filtered, query, language), text.noResults)}</section> : renderCatalog()}
      <footer className="store-footer"><span>ZEN MODS</span><button onClick={() => openPanel('info')}>{text.privacy}</button></footer>
    </main>
    <nav className="store-bottom-nav" aria-label={text.bottomNav} data-active={tab === 'home' ? 'home' : tab === 'apps' ? 'apps' : undefined}>
      <span className="store-nav-indicator" aria-hidden="true" />
      {mobileNav.map(([name, Icon]) => name === 'pricing'
        ? <Link key={name} href="/vip/pricing"><span className="store-nav-icon" aria-hidden="true"><Icon size={20} /></span>{text[name]}</Link>
        : name === 'products'
        ? <Link key={name} href="/products"><span className="store-nav-icon" aria-hidden="true"><Icon size={20} /></span>{text[name]}</Link>
        : <button key={name} aria-current={tab === name ? 'page' : undefined} onClick={() => selectMobileTab(name)}>
          <span className="store-nav-icon" aria-hidden="true">
            {tab === name && mobileTransition?.target === name ? (
              <span className="store-nav-scene" key={mobileTransition.sequence}>
                <span className="store-nav-cube"><span /><span /><span /><span /></span>
                <Icon className="store-nav-settle" size={20} />
              </span>
            ) : <Icon size={20} />}
          </span>
          {text[name]}
        </button>)}
    </nav>
    {panel && <Dialog key={panel} panel={panel} title={panel === 'search' ? text.searchCatalog : panel === 'profile' ? text.profile : panel === 'account' ? text.manage : panel === 'inbox' ? text.inbox : panel === 'settings' ? text.settings : text.privacy} close={closePanel} closeLabel={text.close}>
      {panel === 'search' && <><h2>{text.searchCatalog}</h2><SearchInput label={text.searchApps} value={mobileQuery} onChange={setMobileQuery} />{rows(findMatches(live, mobileQuery, language), text.noResults)}</>}
      {panel === 'profile' && <>
        <h2>{text.account}</h2>
        {account ? <ProfileIdentity account={account} language={language} />
          : accountUnavailable ? <p role="status" className="store-empty">{text.planUnavailable}</p>
          : <Link href="/login" className="store-download store-download-large inline-flex items-center justify-center gap-2"><LogIn size={18} aria-hidden /> {text.googleSignIn}</Link>}
        <div className="store-profile-group">
          {account && <>
            <button type="button" onClick={() => openPanel('account')}><Settings size={18} aria-hidden /> {text.manage}</button>
            <Link href="/request"><MessageSquare size={18} aria-hidden /> {text.request}</Link>
          </>}
          <Link href="/vip/pricing"><Crown size={18} aria-hidden /> {text.pricing}</Link>
          <button type="button" onClick={() => openPanel('settings')}><Settings size={18} aria-hidden /> {text.settings}</button>
        </div>
        {account && <>
          {account.plan === 'VIP' && <Link href="/vip" prefetch={false} className="store-vip-card"><Crown size={24} aria-hidden /><span><strong>{text.vipDashboard}</strong><span>{text.vipHint}</span></span><ChevronRight size={18} aria-hidden /></Link>}
          {account.plan === 'Free' && <Link href="/vip/pricing" className="store-vip-card"><Crown size={24} aria-hidden /><span><strong>{text.upgradeTitle}</strong><span>{text.upgradeHint}</span></span><ChevronRight size={18} aria-hidden /></Link>}
          <form action="/auth/logout" method="post"><button className="store-download store-download-large inline-flex items-center justify-center gap-2"><LogOut size={18} aria-hidden /> {text.signOut}</button></form>
        </>}
        <div className="store-profile-legal"><button onClick={() => openPanel('info')}>{text.privacy}</button></div>
      </>}
      {panel === 'settings' && <ProfileSettings preferences={preferences} back={() => openPanel('profile')} />}
      {panel === 'account' && account && <ManageAccount language={language} account={account} back={() => openPanel('profile')} />}
      {panel === 'inbox' && account && <Inbox language={language} />}
      {panel === 'info' && <><h2>{text.privacy}</h2><p>{text.privacyText}</p></>}
    </Dialog>}
    {account?.plan !== 'VIP' && <VipPromoPopup language={language} />}
  </div>;
}
