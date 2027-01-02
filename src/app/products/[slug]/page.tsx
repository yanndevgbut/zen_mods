import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { MessageCircle, Package, Send } from 'lucide-react';
import { formatIdr, telegramUsername, whatsappNumber } from '@/data/vip';
import { JsonLd } from '@/components/JsonLd';
import { isValidProductSlug, type DigitalProduct } from '@/lib/digital-products';
import { getMaintenanceStatus } from '@/lib/maintenance';
import { getProductBySlug } from '@/lib/product-queries';
import { getPreferences } from '@/lib/preferences-server';
import { productJsonLd, productMetaDescription, siteName, siteUrl, socialImage } from '@/lib/seo';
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

async function loadVisibleProduct(slug: string): Promise<DigitalProduct> {
  if (!isValidProductSlug(slug) || (await getMaintenanceStatus()).enabled) notFound();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  return product;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidProductSlug(slug) || (await getMaintenanceStatus()).enabled) notFound();
  const [product, { language }] = await Promise.all([getProductBySlug(slug), getPreferences()]);
  if (!product) return { title: 'Produk tidak ditemukan' };
  const description = productMetaDescription(product.description);
  const url = `${siteUrl}/products/${product.slug}`;
  const image = socialImage(product.icon_url);
  const title = `${product.name} — ${formatIdr(product.price)}`;
  const alt = language === 'en' ? `${product.name} product icon` : `Ikon produk ${product.name}`;
  return {
    title: title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${siteName}`,
      description,
      url,
      siteName,
      type: 'website',
      locale: language === 'en' ? 'en_US' : 'id_ID',
      images: [{ url: image, alt }],
    },
    twitter: { card: 'summary_large_image', title: `${title} | ${siteName}`, description, images: [{ url: image, alt }] },
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await loadVisibleProduct(slug);
  const { language } = await getPreferences();
  const text = copy[language];
  const urls = productOrderUrls(product.name, product.price, language);
  const iconAlt = language === 'en' ? `${product.name} product icon` : `Ikon produk ${product.name}`;
  return <main id="main-content" className={styles.detailPage}>
    <JsonLd data={productJsonLd(product)} />
    <Link href="/products" className={styles.back}>{text.back}</Link>
    <article className={styles.detailCard}>
      <section className={styles.detailSummary}>
        <div className={styles.detailIcon}>
          {product.icon_url
            ? <Image src={product.icon_url} alt={iconAlt} width={88} height={88} unoptimized />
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
