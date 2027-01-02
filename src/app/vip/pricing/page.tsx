import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, Crown, MessageCircle, Minus, Send } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { getMaintenanceStatus } from '@/lib/maintenance';
import { getPreferences } from '@/lib/preferences-server';
import { formatIdr, planComparison, telegramOrderUrl, vipBenefits, vipPriceIdr, whatsappOrderUrl } from '@/data/vip';
import { defaultOgImage, faqJsonLd, siteName, siteUrl } from '@/lib/seo';
import styles from './pricing.module.css';

export const dynamic = 'force-dynamic';

const copy = {
  id: {
    back: 'Kembali',
    badge: 'Paket VIP',
    heading: 'Buka semua mod khusus VIP',
    subheading: 'Sekali bayar, akses penuh ke mod VIP, link unduhan MediaFire, dan tutorial mod.',
    description: 'Paket VIP ZEN MODS Rp 15.000 sekali bayar: mod khusus VIP, link unduhan MediaFire, dan tutorial mod. Order via WhatsApp atau Telegram.',
    price: formatIdr(vipPriceIdr),
    order: 'Order via Telegram',
    orderWhatsapp: 'Order via WhatsApp',
    orderHint: 'Order diproses manual lewat WhatsApp atau Telegram setelah pembayaran.',
    benefits: 'Manfaat VIP kamu',
    compare: 'Free vs VIP',
    feature: 'Fitur',
    free: 'Free',
    vip: 'VIP',
    yes: 'Termasuk',
    no: 'Tidak termasuk',
    faqTitle: 'Pertanyaan umum',
    faq: [
      { q: 'Bagaimana cara order?', a: 'Klik tombol Order via WhatsApp atau Order via Telegram, sebutkan akun Google kamu, lalu selesaikan pembayaran. Aktivasi VIP dilakukan setelah pembayaran dikonfirmasi.' },
      { q: 'Berapa lama VIP aktif?', a: 'VIP diaktifkan manual oleh admin setelah pembayaran. Tanyakan masa aktif paket saat order.' },
      { q: 'Apakah mod gratis tetap bisa diunduh?', a: 'Ya. Semua mod Free tetap bisa diunduh tanpa VIP. VIP membuka mod khusus VIP dan link unduhan MediaFire.' },
    ],
  },
  en: {
    back: 'Back',
    badge: 'VIP plan',
    heading: 'Unlock every VIP-only mod',
    subheading: 'One payment, full access to VIP mods, MediaFire download links, and mod tutorials.',
    description: 'ZEN MODS VIP plan for Rp 15.000 one-time: VIP-only mods, MediaFire download links, and mod tutorials. Order via WhatsApp or Telegram.',
    price: formatIdr(vipPriceIdr),
    order: 'Order via Telegram',
    orderWhatsapp: 'Order via WhatsApp',
    orderHint: 'Orders are processed manually over WhatsApp or Telegram after payment.',
    benefits: 'Your VIP benefits',
    compare: 'Free vs VIP',
    feature: 'Feature',
    free: 'Free',
    vip: 'VIP',
    yes: 'Included',
    no: 'Not included',
    faqTitle: 'Common questions',
    faq: [
      { q: 'How do I order?', a: 'Tap the Order via WhatsApp or Order via Telegram button, mention your Google account, and complete the payment. VIP is activated once payment is confirmed.' },
      { q: 'How long does VIP last?', a: 'VIP is activated manually by the admin after payment. Ask about the plan duration when you order.' },
      { q: 'Can I still download free mods?', a: 'Yes. Every Free mod stays downloadable without VIP. VIP unlocks VIP-only mods and MediaFire download links.' },
    ],
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  if ((await getMaintenanceStatus()).enabled) notFound();
  const { language } = await getPreferences();
  const text = copy[language];
  const title = `${text.badge} — ${text.price}`;
  const url = `${siteUrl}/vip/pricing`;
  return {
    title,
    description: text.description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${siteName}`,
      description: text.description,
      url,
      siteName,
      type: 'website',
      locale: language === 'en' ? 'en_US' : 'id_ID',
      images: [{ url: defaultOgImage, alt: siteName }],
    },
    twitter: { card: 'summary_large_image', title: `${title} | ${siteName}`, description: text.description, images: [defaultOgImage] },
  };
}

export default async function VipPricingPage() {
  if ((await getMaintenanceStatus()).enabled) notFound();
  const { language } = await getPreferences();
  const text = copy[language];
  const telegramUrl = telegramOrderUrl();
  const whatsappUrl = whatsappOrderUrl();
  return <main id="main-content" className={styles.page}>
    <JsonLd data={faqJsonLd(text.faq)} />
    <Link href="/" className={styles.back}>{text.back}</Link>
    <header className={styles.hero}>
      <span className={styles.badge}><Crown size={15} aria-hidden /> {text.badge}</span>
      <h1>{text.heading}</h1>
      <p>{text.subheading}</p>
      <p className={styles.price}><span>{text.price}</span></p>
      <div className={styles.orderRow}>
        <a className={styles.order} href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden /> {text.orderWhatsapp}</a>
        <a className={`${styles.order} ${styles.orderTelegram}`} href={telegramUrl} target="_blank" rel="noopener noreferrer"><Send size={18} aria-hidden /> {text.order}</a>
      </div>
      <p className={styles.orderHint}>{text.orderHint}</p>
    </header>
    <section className={styles.section} aria-labelledby="vip-benefits">
      <h2 id="vip-benefits">{text.benefits}</h2>
      <ul className={styles.benefits}>{vipBenefits.map((benefit) => <li key={benefit}><Check size={17} aria-hidden /> {benefit}</li>)}</ul>
    </section>
    <section className={styles.section} aria-labelledby="vip-compare">
      <h2 id="vip-compare">{text.compare}</h2>
      <div className={styles.tableWrap}><table className={styles.table}>
        <thead><tr><th scope="col">{text.feature}</th><th scope="col">{text.free}</th><th scope="col" className={styles.vipCol}>{text.vip}</th></tr></thead>
        <tbody>{planComparison.map((row) => <tr key={row.feature}>
          <th scope="row">{row.feature}</th>
          <td data-yes={row.free} aria-label={row.free ? text.yes : text.no}>{row.free ? <Check size={16} aria-hidden /> : <Minus size={16} aria-hidden />}</td>
          <td data-yes={row.vip} className={styles.vipCol} aria-label={row.vip ? text.yes : text.no}>{row.vip ? <Check size={16} aria-hidden /> : <Minus size={16} aria-hidden />}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className={styles.section} aria-labelledby="vip-faq">
      <h2 id="vip-faq">{text.faqTitle}</h2>
      <div className={styles.faq}>{text.faq.map((item) => <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}</div>
    </section>
  </main>;
}
