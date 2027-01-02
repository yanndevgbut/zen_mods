export const siteUrl = 'https://zenxofc.my.id';
export const siteName = 'ZEN MODS';
export const defaultOgImage = '/og-image.png';

const controlChars = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const invisibleChars = /[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff]/g;
const pictographic = /\p{Extended_Pictographic}/gu;

export function cleanSeoText(value: string): string {
  return value
    .replace(controlChars, ' ')
    .replace(invisibleChars, ' ')
    .replace(pictographic, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateSeoText(value: string, max = 155): string {
  const text = cleanSeoText(value);
  const characters = Array.from(text);
  if (characters.length <= max) return text;
  const limit = Math.max(1, max - 1);
  let cut = characters.slice(0, limit).join('');
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > 0) cut = cut.slice(0, lastSpace);
  return `${cut.replace(/[\s,.;:!?–—-]+$/u, '')}…`;
}

export type SeoApp = {
  name: string;
  version: string;
  sizeMb: number;
  kind: 'app' | 'game';
  highlight: string;
  description: string;
  developer: string;
  icon: string;
  banner: string;
};

export function appMetaDescription(app: Pick<SeoApp, 'name' | 'version' | 'sizeMb' | 'highlight' | 'description'>, language: 'id' | 'en' = 'id'): string {
  const highlight = cleanSeoText(app.highlight || app.description);
  const lead = language === 'en'
    ? `Download ${app.name} mod version ${app.version}, ${app.sizeMb} MB`
    : `Download ${app.name} mod versi ${app.version}, ${app.sizeMb} MB`;
  return truncateSeoText(highlight ? `${lead} — ${highlight}.` : `${lead}.`, 155);
}

export function productMetaDescription(description: string): string {
  return truncateSeoText(description, 155);
}

export function socialImage(value: string | null | undefined, fallback = defaultOgImage): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || url.username || url.password) return fallback;
    return url.href;
  } catch {
    return fallback;
  }
}

export function absoluteUrl(pathOrUrl: string): string {
  return new URL(pathOrUrl, siteUrl).href;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function homeJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: siteName, url: `${siteUrl}/`, inLanguage: ['id', 'en'] },
      { '@type': 'Organization', name: siteName, url: `${siteUrl}/`, logo: `${siteUrl}/zen.svg` },
    ],
  };
}

export function appJsonLd(app: SeoApp, url: string, language: 'id' | 'en' = 'id', rating?: { average: number | null; count: number }) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name,
    description: appMetaDescription(app, language),
    applicationCategory: app.kind === 'game' ? 'GameApplication' : 'MobileApplication',
    operatingSystem: 'Android',
    softwareVersion: app.version,
    fileSize: `${app.sizeMb} MB`,
    url,
    image: absoluteUrl(socialImage(app.banner || app.icon)),
  };
  if (app.developer) data.author = { '@type': 'Organization', name: app.developer };
  if (rating && rating.average !== null && rating.count > 0) {
    data.aggregateRating = { '@type': 'AggregateRating', ratingValue: rating.average, reviewCount: rating.count, bestRating: 5, worstRating: 1 };
  }
  return data;
}

export function productJsonLd(product: { name: string; slug: string; description: string; price: number; icon_url: string | null }) {
  const url = absoluteUrl(`/products/${product.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: productMetaDescription(product.description),
    image: absoluteUrl(socialImage(product.icon_url)),
    url,
    brand: { '@type': 'Brand', name: siteName },
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'IDR',
      availability: 'https://schema.org/InStock',
      url,
    },
  };
}

export function faqJsonLd(faq: readonly { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}
