import Image from 'next/image';

export function VerifiedBadge() {
  return <Image className="store-verified" src="/verified.png" width={22} height={22} alt="Admin terverifikasi" />;
}
