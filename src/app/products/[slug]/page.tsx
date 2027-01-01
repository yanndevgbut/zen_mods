import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { MessageCircle, Package, Send } from 'lucide-react';
import { formatIdr, telegramUsername, whatsappNumber } from '@/data/vip';
import { getProductBySlug } from '@/lib/product-queries';
import { getPreferences } from '@/lib/preferences-server';
import styles from '../products.module.css';

export const dynamic = 'force-dynamic';

const copy = {
  id: {
    back: 'Kembali ke produk',
    description: 'Deskripsi',
    orderWhatsapp: 'Order via WhatsApp',
    orderTelegram: 'Order via Telegram',
    orderHint: 'Sebutkan nama produk saat menghubungi admin. Pembayaran diproses manual.',
    orderMessage: (name: string, price: string) => `Halo ZEN MODS, saya mau order produk ${name} (${price}).`,
  },
  en: {
    back: 'Back to products',
    description: 'Description',
    orderWhatsapp: 'Order via WhatsApp',
    orderTelegram: 'Order via Telegram',
    orderHint: 'Mention the product name when contacting the admin. Payment is processed manually.',
    orderMessage: (name: string, price: string) => `Hello ZEN MODS, I want to order ${name} (${price}).`,
  },
} as const;

function productOrderUrls(name: string, price: number, language: 'id' | 'en') {
  const message = encodeURIComponent(copy[language].orderMessage(name, formatIdr(price)));
  return {
    whatsapp: `https://wa.me/${whatsappNumber}?text=${message}`,
    telegram: `https://t.me/${telegramUsername}`,
  };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  return product ? { title: product.name, description: product.description } : { title: 'Produk tidak ditemukan' };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) notFound();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const { language } = await getPreferences();
  const text = copy[language];
  const urls = productOrderUrls(product.name, product.price, language);
  return <main id="main-content" className={styles.detailPage}>
    <Link href="/products" className={styles.back}>{text.back}</Link>
    <article className={styles.detailCard}>
      <section className={styles.detailSummary}>
        <div className={styles.detailIcon}>
          {product.icon_url
            ? <Image src={product.icon_url} alt="" width={88} height={88} unoptimized />
            : <Package size={44} aria-hidden />}
        </div>
        <h1>{product.name}</h1>
        <p className={styles.detailPrice}>{formatIdr(product.price)}</p>
        <div className={styles.orderRow}>
          <a className={styles.orderWhatsapp} href={urls.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden /> {text.orderWhatsapp}</a>
          <a className={styles.orderTelegram} href={urls.telegram} target="_blank" rel="noopener noreferrer"><Send size={18} aria-hidden /> {text.orderTelegram}</a>
        </div>
        <p className={styles.orderHint}>{text.orderHint}</p>
      </section>
      <section className={styles.detailDescription} aria-labelledby={styles.descriptionTitle}>
        <h2 id={styles.descriptionTitle} className={styles.descriptionTitle}>{text.description}</h2>
        <p className={styles.detailDesc}>{product.description}</p>
      </section>
    </article>
  </main>;
}
