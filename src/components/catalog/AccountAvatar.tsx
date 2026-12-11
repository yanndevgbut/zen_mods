'use client';

import Image from 'next/image';
import { useState } from 'react';
import { UserRound } from 'lucide-react';
import type { getStoreAccount } from '@/lib/supabase/auth';

export type StoreAccount = Extract<Awaited<ReturnType<typeof getStoreAccount>>, { status: 'ready' }>['account'];

export function AccountAvatar({ account, size = 30 }: { account: StoreAccount | null; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const url = account?.avatarUrl;
  return <span className="store-avatar" aria-hidden="true">{url && failed !== url
    ? <Image src={url} width={size} height={size} alt="" unoptimized referrerPolicy="no-referrer" onError={() => setFailed(url)} />
    : account ? account.initial : <UserRound size={18} />}</span>;
}
