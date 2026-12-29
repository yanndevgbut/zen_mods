import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { Package } from 'lucide-react';
import { formatIdr } from '@/data/vip';
import { listActiveProducts } from '@/lib/product-queries';
import { getPreferences } from '@/lib/preferences-server';
import styles from './products.module.css';

export const dynamic = 'force-dynamic';

const copy = {
  id: { title: 'Produk Digital', subtitle: 'Produk digital pilihan ZEN MODS. Order lewat WhatsApp atau Telegram.', detail: 'Lihat detail', empty: 'Belum ada produk digital.', back: 'Kembali' },
  en: { title: 'Digital Products', subtitle: 'Selected ZEN MODS digital products. Order via WhatsApp or Telegram.', detail: 'View details', empty: 'No digital products yet.', back: 'Back' },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getPreferences();
  return { title: copy[language].title };
}

export default async function ProductsPage() {
  const { language } = await getPreferences();
  const text = copy[language];
  const products = await listActiveProducts();
  return <main id="main-content" className={styles.page}>
    <Link href="/" className={styles.back}>{text.back}</Link>
    <header className={styles.head}>
      <h1>{text.title}</h1>
      <p>{text.subtitle}</p>
    </header>
    {!products || !products.length
      ? <p className={styles.empty}>{text.empty}</p>
      : <ul className={styles.grid}>{products.map((product) => (
        <li key={product.id} className={styles.card}>
          <div className={styles.icon}>
            {product.icon_url
              ? <Image src={product.icon_url} alt="" width={56} height={56} unoptimized />
              : <Package size={28} aria-hidden />}
          </div>
          <h2>{product.name}</h2>
          <p className={styles.desc}>{product.description}</p>
          <p className={styles.price}>{formatIdr(product.price)}</p>
          <Link href={`/products/${product.slug}`} className={styles.link}>{text.detail}</Link>
        </li>
      ))}</ul>}
  </main>;
}
