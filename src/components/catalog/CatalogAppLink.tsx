'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';
import { catalogAppPath } from '@/lib/catalog-path';
import type { Language } from '@/lib/preferences';
import styles from './CatalogAppLink.module.css';

function PendingApp({ language }: { language: Language }) {
  const { pending } = useLinkStatus();
  return <span role="status" className={styles.status}>
    {pending && <><span className={styles.spinner} aria-hidden="true" /><span className="sr-only">{language === 'en' ? 'Loading app details…' : 'Memuat detail aplikasi…'}</span></>}
  </span>;
}

export function CatalogAppLink({ slug, language, className, label, children }: { slug: string; language: Language; className?: string; label?: string; children: ReactNode }) {
  return <Link href={catalogAppPath(slug)} prefetch={false} className={`${styles.link}${className ? ` ${className}` : ''}`} aria-label={label}>
    {children}<PendingApp language={language} />
  </Link>;
}
