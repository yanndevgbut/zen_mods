import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/shell';
import './admin.css';

export const metadata: Metadata = {
  title: { default: 'Admin Console | ZEN MODS', template: '%s | ZEN MODS Admin' },
  description: 'Kelola katalog, antrean request, pengguna, dan pengaturan ZEN MODS.',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
