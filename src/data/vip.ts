import type { Plan } from '@/types/app';

export const whatsappNumber = '6287879289801';
export const vipPriceIdr = 15000;

export const vipOrderMessage = [
  'Halo ZEN MODS, saya mau order paket VIP (Rp 15.000).',
  'Mohon info cara pembayarannya. Terima kasih.',
].join('\n');

export function whatsappOrderUrl(message = vipOrderMessage) {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function formatIdr(value: number) {
  return `Rp ${value.toLocaleString('id-ID')}`;
}

export const vipBenefits = [
  'Akses semua mod khusus VIP di katalog',
  'Link unduhan VIP untuk setiap rilis aplikasi',
  'Dashboard VIP dengan daftar aplikasi khusus',
  'Tutorial mod langkah demi langkah',
] as const;

export const planComparison: readonly { feature: string; free: boolean; vip: boolean }[] = [
  { feature: 'Katalog aplikasi dan game gratis', free: true, vip: true },
  { feature: 'Request mod', free: true, vip: true },
  { feature: 'Mod khusus VIP', free: false, vip: true },
  { feature: 'Link unduhan VIP tiap rilis', free: false, vip: true },
  { feature: 'Tutorial mod', free: false, vip: true },
] as const satisfies readonly { feature: string; free: boolean; vip: boolean }[];

export type VipPlan = Extract<Plan, 'VIP'>;
