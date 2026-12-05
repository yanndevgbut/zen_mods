'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Layers3 } from 'lucide-react';
import type { Language } from '@/lib/preferences';
import type { AppItem, Plan } from '@/types/app';
import type { AppRelease } from '@/types/app-release';
import { VersionDownload } from './VersionDownload';
import { getStoreCopy } from './store-copy';

export function VipBadge({ label }: { label: string }) {
  return <span className="store-vip-badge">{label}</span>;
}

export function AppIcon({ app, size }: { app: AppItem; size: number }) {
  const [failed, setFailed] = useState('');
  return app.icon && failed !== app.icon
    ? <Image className="store-app-icon" src={app.icon} alt="" width={size} height={size} unoptimized onError={() => setFailed(app.icon)} />
    : <span className="store-app-icon store-placeholder" style={{ width: size, height: size }}><Layers3 size={size * .4} aria-hidden /></span>;
}

export function AppDownload({ app, language, plan, accountUnavailable, releases, large = false }: { app: AppItem; language: Language; plan: Plan | null; accountUnavailable: boolean; releases?: AppRelease[]; large?: boolean }) {
  const text = getStoreCopy(language);
  const className = `store-download${large ? ' store-download-large' : ''}`;
  if (accountUnavailable) return <button type="button" className={className} disabled>{text.planUnavailable}</button>;
  if (app.accessPlan === 'VIP' && plan !== 'VIP') return <button type="button" className={className} disabled>{text.vipOnly}</button>;
  if (!plan) return <Link className={className} href="/login">{large ? text.signInDownload : text.signIn}</Link>;
  return <VersionDownload language={language} plan={plan} slug={app.slug} name={app.name} releases={releases} className={className}>{large ? text.downloadApk : text.download}</VersionDownload>;
}
