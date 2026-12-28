import type { Plan } from '@/types/app';

export const whatsappNumber = '6287879289801';
export const telegramUsername = 'zenx_pemula';
export const vipPriceIdr = 15000;

export const vipOrderMessage = [
  'Halo ZEN MODS, saya mau order paket VIP (Rp 15.000).',
  'Mohon info cara pembayarannya. Terima kasih.',
].join('\n');

export function telegramOrderUrl(message = vipOrderMessage) {
  return `https://t.me/${telegramUsername}?text=${encodeURIComponent(message)}`;
}

export function whatsappOrderUrl(message = vipOrderMessage) {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function formatIdr(value: number) {
  return `Rp ${value.toLocaleString('id-ID')}`;
}

export const vipBenefits = [
  'Akses semua mod khusus VIP di katalog',
  'Link unduhan langsung MediaFire',
  'Dashboard VIP dengan daftar aplikasi khusus',
  'Tutorial mod langkah demi langkah',
  'Free Alight Motion 6–12 bulan private',
  'Bebas request aplikasi',
  'Tools for modded',
  'Bebas promosi di grup admin',
] as const;

export const planComparison: readonly { feature: string; free: boolean; vip: boolean }[] = [
  { feature: 'Katalog aplikasi dan game gratis', free: true, vip: true },
  { feature: 'Request mod', free: true, vip: true },
  { feature: 'Mod khusus VIP', free: false, vip: true },
  { feature: 'Link unduhan langsung MediaFire', free: false, vip: true },
  { feature: 'Tutorial mod', free: false, vip: true },
  { feature: 'Alight Motion 6–12 bulan private', free: false, vip: true },
  { feature: 'Bebas request aplikasi', free: false, vip: true },
  { feature: 'Tools for modded', free: false, vip: true },
  { feature: 'Bebas promosi di grup admin', free: false, vip: true },
] as const satisfies readonly { feature: string; free: boolean; vip: boolean }[];

export type VipPlan = Extract<Plan, 'VIP'>;
