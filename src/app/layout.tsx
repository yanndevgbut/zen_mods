import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import { defaultPreferences } from '@/lib/preferences';
import { getPreferences } from '@/lib/preferences-server';
import { defaultOgImage, siteName, siteUrl } from '@/lib/seo';
import './globals.css';

const jakarta = localFont({ src: './fonts/plus-jakarta-sans.woff2', variable: '--font-jakarta', weight: '200 800', display: 'swap' });
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;

const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'ZEN MODS — Katalog Aplikasi dan Game', template: '%s | ZEN MODS' },
  description: 'Telusuri katalog aplikasi dan game Android. Lihat detail versi, ukuran, dan fitur mod sebelum mengunduh.',
  openGraph: {
    title: 'ZEN MODS',
    description: 'Katalog aplikasi dan game Android.',
    url: '/',
    siteName,
    locale: 'id_ID',
    type: 'website',
    images: [{ url: defaultOgImage, alt: siteName }],
  },
  twitter: { card: 'summary_large_image', title: 'ZEN MODS', description: 'Katalog aplikasi dan game Android.' },
  icons: {
    icon: [{ url: '/zen.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: 'any' }],
    apple: '/apple-touch-icon.png',
  },
  ...(googleVerification ? { verification: { google: googleVerification } } : {}),
  other: { 'page-type': 'software', 'site-kind': 'software' },
};

async function getLayoutPreferences() {
  const requestHeaders = await headers();
  return requestHeaders.get('x-zen-admin-ui') === '1' ? defaultPreferences : getPreferences();
}

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getLayoutPreferences();
  if (language === 'id') return metadata;
  return {
    ...metadata,
    title: { default: 'ZEN MODS — Apps and Games Catalog', template: '%s | ZEN MODS' },
    description: 'Browse Android apps and games. Check versions, file sizes, and mod features before downloading.',
    openGraph: {
      title: 'ZEN MODS',
      description: 'Android apps and games catalog.',
      url: '/',
      siteName,
      locale: 'en_US',
      type: 'website',
      images: [{ url: defaultOgImage, alt: siteName }],
    },
    twitter: { card: 'summary_large_image', title: 'ZEN MODS', description: 'Android apps and games catalog.' },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await getLayoutPreferences();
  return { themeColor: theme === 'light' ? '#f2f5fa' : '#0e1014', colorScheme: theme, viewportFit: 'cover' };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { language, theme } = await getLayoutPreferences();
  return <html lang={language} data-theme={theme} data-type="software" className={jakarta.variable}><body><a className="skip-link" href="#main-content">{language === 'en' ? 'Skip to content' : 'Lewati ke konten'}</a>{children}</body></html>;
}
