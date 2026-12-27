import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, Crown, Minus, MessageCircle } from 'lucide-react';
import { getPreferences } from '@/lib/preferences-server';
import { formatIdr, planComparison, vipBenefits, vipPriceIdr, whatsappOrderUrl } from '@/data/vip';
import styles from './pricing.module.css';

export const dynamic = 'force-dynamic';

const copy = {
  id: {
    back: 'Kembali',
    badge: 'Paket VIP',
    heading: 'Buka semua mod khusus VIP',
    subheading: 'Sekali bayar, akses penuh ke mod VIP, link unduhan khusus, dan tutorial mod.',
    price: formatIdr(vipPriceIdr),
    order: 'Order via WhatsApp',
    orderHint: 'Order diproses manual lewat WhatsApp setelah pembayaran.',
    benefits: 'Yang kamu dapat',
    compare: 'Free vs VIP',
    feature: 'Fitur',
    free: 'Free',
    vip: 'VIP',
    yes: 'Termasuk',
    no: 'Tidak termasuk',

    faqTitle: 'Pertanyaan umum',
    faq: [
      { q: 'Bagaimana cara order?', a: 'Klik tombol Order via WhatsApp, sebutkan akun Google kamu, lalu selesaikan pembayaran. Aktivasi VIP dilakukan setelah pembayaran dikonfirmasi.' },
      { q: 'Berapa lama VIP aktif?', a: 'VIP diaktifkan manual oleh admin setelah pembayaran. Tanyakan masa aktif paket saat order.' },
      { q: 'Apakah mod gratis tetap bisa diunduh?', a: 'Ya. Semua mod Free tetap bisa diunduh tanpa VIP. VIP membuka mod khusus VIP dan link unduhan VIP.' },
    ],
  },
  en: {
    back: 'Back',
    badge: 'VIP plan',
    heading: 'Unlock every VIP-only mod',
    subheading: 'One payment, full access to VIP mods, dedicated download links, and mod tutorials.',
    price: formatIdr(vipPriceIdr),
    order: 'Order via WhatsApp',
    orderHint: 'Orders are processed manually over WhatsApp after payment.',
    benefits: 'What you get',
    compare: 'Free vs VIP',
    feature: 'Feature',
    free: 'Free',
    vip: 'VIP',
    yes: 'Included',
    no: 'Not included',
    faqTitle: 'Common questions',
    faq: [
      { q: 'How do I order?', a: 'Tap the Order via WhatsApp button, mention your Google account, and complete the payment. VIP is activated once payment is confirmed.' },
      { q: 'How long does VIP last?', a: 'VIP is activated manually by the admin after payment. Ask about the plan duration when you order.' },
      { q: 'Can I still download free mods?', a: 'Yes. Every Free mod stays downloadable without VIP. VIP unlocks VIP-only mods and VIP download links.' },
    ],
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getPreferences();
  return { title: `${copy[language].badge} — ${copy[language].price}` };
}

export default async function VipPricingPage() {
  const { language } = await getPreferences();
  const text = copy[language];
  const orderUrl = whatsappOrderUrl();
  return <main id="main-content" className={styles.page}>
    <Link href="/" className={styles.back}>{text.back}</Link>
    <header className={styles.hero}>
      <span className={styles.badge}><Crown size={15} aria-hidden /> {text.badge}</span>
      <h1>{text.heading}</h1>
      <p>{text.subheading}</p>
      <p className={styles.price}><span>{text.price}</span></p>
      <a className={styles.order} href={orderUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden /> {text.order}</a>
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
    <footer className={styles.footerCta}>
      <p className={styles.price}><span>{text.price}</span></p>
      <a className={styles.order} href={orderUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden /> {text.order}</a>
    </footer>
  </main>;
}
