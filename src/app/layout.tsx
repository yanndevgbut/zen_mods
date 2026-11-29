import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const jakarta = localFont({ src: './fonts/plus-jakarta-sans.woff2', variable: '--font-jakarta', weight: '200 800', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'ZEN MODS — Katalog Aplikasi dan Game', template: '%s | ZEN MODS' },
  description: 'Telusuri katalog aplikasi dan game Android. Lihat detail versi, ukuran, dan fitur mod sebelum mengunduh.',
  openGraph: { title: 'ZEN MODS', description: 'Katalog aplikasi dan game Android.', locale: 'id_ID', type: 'website' },
  icons: { icon: '/zen.svg' },
  other: { 'page-type': 'software', 'site-kind': 'software' },
};

export const viewport: Viewport = { themeColor: '#0E1014', colorScheme: 'dark', viewportFit: 'cover' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" data-type="software" className={jakarta.variable}><body><a className="skip-link" href="#main-content">Lewati ke konten</a>{children}</body></html>;
}
