import Image from 'next/image';

export function VerifiedBadge() {
  return <Image className="store-verified" src="/verified.png" width={20} height={20} alt="Admin terverifikasi" />;
}
