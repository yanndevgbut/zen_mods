import Image from 'next/image';
import type { Language } from '@/lib/preferences';

export function VerifiedBadge({ language = 'id' }: { language?: Language }) {
  return <Image className="store-verified" src="/verified.png" width={22} height={22} alt={language === 'en' ? 'Verified admin' : 'Admin terverifikasi'} />;
}
