import Image from 'next/image';

export function VerifiedBadge() {
  return <Image className="store-verified" src="/verified.png" width={16} height={16} alt="Admin terverifikasi" />;
}
