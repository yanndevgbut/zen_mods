'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, Box, Check, Layers, LayoutGrid, Menu, MessageSquare, Plus, Search, Settings, Users, X } from 'lucide-react';
import type { AppItem } from '@/types/app';
import { useCatalog } from '@/lib/repositories/catalog';
import { CatalogEditor } from './catalog-editor';
import { AdminStateProvider, useAdminState } from './state';

const links = [
  { href: '/admin', label: 'Overview', icon: LayoutGrid },
  { href: '/admin/catalog', label: 'Katalog Mod', icon: Box },
  { href: '/admin/requests', label: 'Antrean Request', icon: MessageSquare },
  { href: '/admin/users', label: 'Pengguna', icon: Users },
  { href: '/admin/settings', label: 'Pengaturan', icon: Settings },
] as const;

const ActionsContext = createContext<{
  edit: (app?: AppItem) => void;
  notify: (message: string) => void;
  search: string;
  setSearch: (search: string) => void;
} | null>(null);

export function useAdminActions() {
  const actions = useContext(ActionsContext);
  if (!actions) throw new Error('AdminShell is required');
  return actions;
}

export function AdminShell({ children }: { children: ReactNode }) {
  return <AdminStateProvider><Workspace>{children}</Workspace></AdminStateProvider>;
}

function Workspace({ children }: { children: ReactNode }) {
  const { apps } = useCatalog();
  const { requests } = useAdminState();
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<{ app?: AppItem } | null>(null);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const section = links.find((item) => item.href === pathname) ?? links[0];
  const pending = requests.filter((request) => request.status === 'pending').length;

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

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pathname !== '/admin/catalog') router.push('/admin/catalog');
  }

  return (
    <ActionsContext.Provider value={{ edit, notify, search, setSearch }}>
      <div className="za-shell" lang="id">
        {menu && <div className="za-overlay" onClick={closeMenu} aria-hidden="true" />}
        <aside ref={sidebar} className={`za-sidebar${menu ? ' za-sidebar-open' : ''}`} id="za-sidebar">
          <div className="za-brand-row">
            <Link className="za-brand" href="/admin" onClick={() => setMenu(false)}>
              <span className="za-mark"><Layers size={17} aria-hidden="true" /></span>
              <span>ZEN MODS</span><span className="za-tag">ADMIN</span>
            </Link>
            <button className="za-icon-button za-sidebar-close" ref={closeButton} onClick={closeMenu} aria-label="Tutup menu"><X size={17} /></button>
          </div>
          <nav className="za-nav" aria-label="Navigasi admin">
            {links.map(({ href, icon: Icon, label }, index) => (
              <div key={href}>
                {index === 0 && <p className="za-nav-label">Utama</p>}
                {index === 3 && <p className="za-nav-label">Sistem</p>}
                <Link href={href} className="za-nav-link" aria-current={section.href === href ? 'page' : undefined} onClick={() => setMenu(false)}>
                  <Icon size={18} aria-hidden="true" /><span>{label}</span>
                  {index === 1 && <span className="za-nav-count za-mono">{apps.length}</span>}
                  {index === 2 && <span className="za-nav-count za-mono" aria-label={`${pending} request menunggu`}>{pending}</span>}
                </Link>
              </div>
            ))}
          </nav>
          <div className="za-sidebar-foot">
            <Link href="/" className="za-store-link">Lihat ZEN MODS <ArrowUpRight size={15} aria-hidden="true" /></Link>
            <div className="za-account">
              <span className="za-avatar">YW</span>
              <div><strong>Yann waras</strong><span>Super Admin</span></div>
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
              <form onSubmit={submitSearch} role="search" className="za-search za-global-search">
                <Search size={16} aria-hidden="true" />
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Cari katalog" placeholder="Cari mod atau versi..." />
              </form>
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
