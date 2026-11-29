import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/shell';
import { AdminAccessMessage, getAdminAccess } from './access';
import './admin.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { default: 'Admin Console | ZEN MODS', template: '%s | ZEN MODS Admin' },
  description: 'Kelola katalog, antrean request, pengguna, dan pengaturan ZEN MODS.',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  return <AdminShell name={access.name}>{children}</AdminShell>;
}
