'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from 'react';
import type { FormEvent, ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link, { useLinkStatus } from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowUpRight, Box, Check, Layers, LayoutGrid, Mail, Menu, MessageSquare, MonitorPlay, Package, Plus, RefreshCw, Search, Settings, Tags, Users, X } from 'lucide-react';
import { catalogStatuses } from '@/data/admin';
import type { AppItem } from '@/types/app';

const CatalogEditor = dynamic(() => import('./catalog-editor').then((module) => module.CatalogEditor), {
  loading: () => <p className="za-editor-loading" role="status">Memuat editor…</p>,
});

const links = [
  { href: '/admin', label: 'Overview', icon: LayoutGrid },
  { href: '/admin/catalog', label: 'Katalog Mod', icon: Box },
  { href: '/admin/update-apps', label: 'Update Apps', icon: RefreshCw },
  { href: '/admin/categories', label: 'Kategori', icon: Tags },
  { href: '/admin/tutorials', label: 'Tutorial VIP', icon: MonitorPlay },
  { href: '/admin/products', label: 'Produk Digital', icon: Package },
  { href: '/admin/requests', label: 'Antrean Request', icon: MessageSquare },
  { href: '/admin/users', label: 'Pengguna', icon: Users },
  { href: '/admin/messages', label: 'Pesan', icon: Mail },
  { href: '/admin/settings', label: 'Pengaturan', icon: Settings },
] as const;

const ActionsContext = createContext<{
  edit: (app?: AppItem) => void;
  notify: (message: string) => void;
} | null>(null);

export function AdminLinkPending() {
  const { pending } = useLinkStatus();
  return <span className="za-link-pending" data-pending={pending} role="status">{pending && <span className="za-sr">Memuat halaman admin…</span>}</span>;
}

export function AdminSearch({ path, query, filters, label, placeholder, className = '' }: {
  path: string;
  query: string;
  filters?: Record<string, string>;
  label: string;
  placeholder: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    const params = new URLSearchParams(filters);
    if (value) params.set('q', value);
    const suffix = params.toString();
    startTransition(() => router.push(suffix ? `${path}?${suffix}` : path));
  }

  return (
    <form className={`za-search ${className}`} action={path} onSubmit={submit} role="search" aria-label={label}>
      {Object.entries(filters ?? {}).map(([key, value]) => <input type="hidden" name={key} value={value} key={key} />)}
      <input key={query} type="search" name="q" defaultValue={query} maxLength={120} aria-label={label} placeholder={placeholder} />
      <button type="submit" className="za-search-submit" aria-label={label} disabled={pending}><Search size={16} aria-hidden="true" /></button>
      <span className="za-link-pending" data-pending={pending} role="status">{pending && <span className="za-sr">Mencari…</span>}</span>
    </form>
  );
}

export function AdminPagination({ href, page, hasNext }: { href: string; page: number; hasNext: boolean }) {
  const separator = href.includes('?') ? '&' : '?';
  function pageHref(number: number) { return number === 1 ? href : `${href}${separator}page=${number}`; }
  if (page === 1 && !hasNext) return null;
  return (
    <nav className="za-pagination" aria-label="Paginasi">
      {page > 1 && <Link href={pageHref(page - 1)} prefetch={false} className="za-button za-secondary">Sebelumnya <AdminLinkPending /></Link>}
      <span className="za-sub za-mono" aria-current="page">Halaman {page}</span>
      {hasNext && <Link href={pageHref(page + 1)} prefetch={false} className="za-button za-secondary">Berikutnya <AdminLinkPending /></Link>}
    </nav>
  );
}

export function useAdminActions() {
  const actions = useContext(ActionsContext);
  if (!actions) throw new Error('AdminShell is required');
  return actions;
}

export function AdminShell({ children, name }: { children: ReactNode; name: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [menu, setMenu] = useState(false);
  const [editor, setEditor] = useState<{ app?: AppItem } | null>(null);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const section = links.find((item) => item.href === pathname) ?? links[0];
  const inCatalog = pathname === '/admin/catalog';
  const inUpdateApps = pathname === '/admin/update-apps';
  const catalogStatus = inCatalog ? catalogStatuses.find((status) => status === params.get('status')) : undefined;
  const catalogQuery = inCatalog ? (params.get('q') ?? '').replace(/\0/g, '').trim().slice(0, 120) : '';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

  const notify = useCallback((message: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(''), 2600);
  }, []);
  const edit = useCallback((app?: AppItem) => setEditor({ app }), []);

  useEffect(() => () => { if (noticeTimer.current) clearTimeout(noticeTimer.current); }, []);
  useEffect(() => {
    if (!menu) return;
    closeButton.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenu(false);
        requestAnimationFrame(() => menuButton.current?.focus());
      }
      if (event.key !== 'Tab') return;
      const focusable = sidebar.current?.querySelectorAll<HTMLElement>('a[href], button');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!sidebar.current?.contains(document.activeElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    const desktop = window.matchMedia('(min-width: 960px)');
    const onResize = () => { if (desktop.matches) setMenu(false); };
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onResize);
    };
  }, [menu]);

  function closeMenu() {
    setMenu(false);
    requestAnimationFrame(() => menuButton.current?.focus());
  }

  return (
    <ActionsContext.Provider value={{ edit, notify }}>
      <div className="za-shell" lang="id">
        {menu && <div className="za-overlay" onClick={closeMenu} aria-hidden="true" />}
        <aside ref={sidebar} className={`za-sidebar${menu ? ' za-sidebar-open' : ''}`} id="za-sidebar">
          <div className="za-brand-row">
            <Link className="za-brand" href="/admin" prefetch={false} onNavigate={() => setMenu(false)}>
              <span className="za-mark"><Layers size={17} aria-hidden="true" /></span>
              <span>ZEN MODS</span><span className="za-tag">ADMIN</span>
            </Link>
            <button className="za-icon-button za-sidebar-close" ref={closeButton} onClick={closeMenu} aria-label="Tutup menu"><X size={17} /></button>
          </div>
          <nav className="za-nav" aria-label="Navigasi admin">
            {links.map(({ href, icon: Icon, label }) => (
              <div key={href}>
                {href === '/admin' && <p className="za-nav-label">Utama</p>}
                {href === '/admin/users' && <p className="za-nav-label">Sistem</p>}
                <Link href={href} prefetch={false} className="za-nav-link" aria-current={section.href === href ? 'page' : undefined} onNavigate={() => setMenu(false)}>
                  <Icon size={18} aria-hidden="true" /><span>{label}</span><AdminLinkPending />
                </Link>
              </div>
            ))}
          </nav>
          <div className="za-sidebar-foot">
            <Link href="/" className="za-store-link">Lihat ZEN MODS <ArrowUpRight size={15} aria-hidden="true" /></Link>
            <div className="za-account">
              <span className="za-avatar" aria-hidden="true">{initials}</span>
              <div><strong>{name}</strong><span>Super Admin</span></div>
            </div>
          </div>
        </aside>
        <div className="za-workspace" inert={menu}>
          <header className="za-topbar">
            <div className="za-topbar-side">
              <button className="za-icon-button za-menu" ref={menuButton} onClick={() => setMenu(true)} aria-label="Buka menu" aria-controls="za-sidebar" aria-expanded={menu}><Menu size={20} /></button>
              <h1>{section.label}</h1>
            </div>
            <div className="za-topbar-side">
              {!inUpdateApps && <AdminSearch path="/admin/catalog" query={catalogQuery} filters={catalogStatus ? { status: catalogStatus } : undefined} label="Cari katalog" placeholder="Cari mod atau versi..." className="za-global-search" />}
              <button className="za-button za-primary" onClick={() => edit()}><Plus size={17} aria-hidden="true" />Tambah Mod</button>
            </div>
          </header>
          <main id="main-content" className="za-content" tabIndex={-1}>{children}</main>
        </div>
        {editor && <CatalogEditor app={editor.app} onClose={() => setEditor(null)} onSave={(message) => { setEditor(null); notify(message); }} />}
        <div className="za-live" role="status" aria-live="polite">{notice && <div className="za-toast"><Check size={16} aria-hidden="true" />{notice}</div>}</div>
      </div>
    </ActionsContext.Provider>
  );
}
