import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { Package } from 'lucide-react';
import { formatIdr } from '@/data/vip';
import { listActiveProducts } from '@/lib/product-queries';
import { getPreferences } from '@/lib/preferences-server';
import { defaultOgImage, siteName, siteUrl } from '@/lib/seo';
import styles from './products.module.css';

export const dynamic = 'force-dynamic';

const copy = {
  id: {
    title: 'Aplikasi Premium',
    description: 'Daftar aplikasi premium pilihan ZEN MODS. Bandingkan aplikasi gratis dan premium, lalu order langsung via WhatsApp atau Telegram.',
    iconAlt: (name: string) => `Ikon produk ${name}`,
    detail: 'Lihat detail', empty: 'Belum ada produk digital.', back: 'Kembali',
    compareTitle: 'Apa Bedanya Aplikasi Gratis Dengan Aplikasi Premium?',
    compareIntro: 'Aplikasi Gratis cocok buat coba-coba, sedangkan Aplikasi Premium dibuat buat kamu yang mau pengalaman full tanpa batasan.',
    freeTitle: 'APLIKASI GRATIS',
    freePoints: ['Gratis tanpa biaya', 'Ada iklan', 'Fitur dasar saja', 'Ada batasan / limit pemakaian', 'Kualitas standar', 'Beberapa fitur penting dikunci'],
    premiumTitle: 'APLIKASI PREMIUM',
    premiumPoints: ['Semua fitur terbuka penuh', 'Bebas iklan', 'Tanpa batasan / limit', 'Kualitas maksimal / HD', 'Update lebih cepat & prioritas', 'Support prioritas dibantu admin'],
    conclusionTitle: 'Kesimpulan:',
    conclusion: 'Aplikasi Gratis menawarkan fitur dasar tanpa biaya tetapi sering disertai iklan, sedangkan Aplikasi Premium membuka seluruh fitur secara menyeluruh & bebas iklan.',
  },
  en: {
    title: 'Premium Apps',
    description: 'Browse ZEN MODS premium apps. Compare free and premium apps, then order directly via WhatsApp or Telegram.',
    iconAlt: (name: string) => `${name} product icon`,
    detail: 'View details', empty: 'No digital products yet.', back: 'Back',
    compareTitle: 'What Is the Difference Between Free and Premium Apps?',
    compareIntro: 'Free apps are great for trying things out, while Premium apps are made for you who want a full experience without limits.',
    freeTitle: 'FREE APPS',
    freePoints: ['Free of charge', 'Contains ads', 'Basic features only', 'Usage limits apply', 'Standard quality', 'Some important features are locked'],
    premiumTitle: 'PREMIUM APPS',
    premiumPoints: ['All features fully unlocked', 'Ad-free', 'No usage limits', 'Maximum / HD quality', 'Faster updates & priority', 'Priority support assisted by admin'],
    conclusionTitle: 'Conclusion:',
    conclusion: 'Free apps offer basic features at no cost but often come with ads, while Premium apps unlock every feature completely & ad-free.',
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getPreferences();
  const text = copy[language];
  const url = `${siteUrl}/products`;
  return {
    title: text.title,
    description: text.description,
    alternates: { canonical: url },
    openGraph: {
      title: `${text.title} | ${siteName}`,
      description: text.description,
      url,
      siteName,
      type: 'website',
      locale: language === 'en' ? 'en_US' : 'id_ID',
      images: [{ url: defaultOgImage, alt: siteName }],
    },
    twitter: { card: 'summary_large_image', title: `${text.title} | ${siteName}`, description: text.description, images: [defaultOgImage] },
  };
}

export default async function ProductsPage() {
  const { language } = await getPreferences();
  const text = copy[language];
  const products = await listActiveProducts();
  return <main id="main-content" className={styles.page}>
    <Link href="/" className={styles.back}>{text.back}</Link>
    <header className={styles.head}>
      <h1>{text.title}</h1>
    </header>
    {!products || !products.length
      ? <p className={styles.empty}>{text.empty}</p>
      : <ul className={styles.grid}>{products.map((product) => (
        <li key={product.id} className={styles.card}>
          <div className={styles.icon}>
            {product.icon_url
              ? <Image src={product.icon_url} alt={text.iconAlt(product.name)} width={56} height={56} unoptimized />
              : <Package size={28} aria-hidden />}
          </div>
          <h2>{product.name}</h2>
          <p className={styles.price}>{formatIdr(product.price)}</p>
          <Link href={`/products/${product.slug}`} className={styles.link}>{text.detail}</Link>
        </li>
      ))}</ul>}
    <section className={styles.compare} aria-labelledby={styles.compareTitle}>
      <h2>{text.compareTitle}</h2>
      <p className={styles.compareIntro}>{text.compareIntro}</p>
      <div className={styles.compareGrid}>
        <div className={styles.compareCard}>
          <h3>{text.freeTitle}</h3>
          <ul>{text.freePoints.map((point) => <li key={point}>{point}</li>)}</ul>
        </div>
        <div className={`${styles.compareCard} ${styles.comparePremium}`}>
          <h3>{text.premiumTitle}</h3>
          <ul>{text.premiumPoints.map((point) => <li key={point}>{point}</li>)}</ul>
        </div>
      </div>
      <div className={styles.compareConclusion}>
        <h3>{text.conclusionTitle}</h3>
        <p>{text.conclusion}</p>
      </div>
    </section>
  </main>;
}
