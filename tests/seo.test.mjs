import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  appJsonLd,
  appMetaDescription,
  cleanSeoText,
  faqJsonLd,
  homeJsonLd,
  productJsonLd,
  productMetaDescription,
  serializeJsonLd,
  socialImage,
  truncateSeoText,
} from '../src/lib/seo.ts';

test('cleanSeoText drops control characters, invisible characters and emoji', () => {
  assert.equal(cleanSeoText('  Mod\u0000\u200b 🔥 keren\tsekali  '), 'Mod keren sekali');
});

test('truncateSeoText cuts at word boundary and stays within the limit', () => {
  const text = 'a'.repeat(80) + ' ' + 'b'.repeat(80);
  const result = truncateSeoText(text, 155);
  assert.ok(Array.from(result).length <= 155);
  assert.ok(result.endsWith('…'));
  assert.equal(result, `${'a'.repeat(80)}…`);
});

test('truncateSeoText leaves short text untouched and strips trailing punctuation before ellipsis', () => {
  assert.equal(truncateSeoText('Deskripsi pendek.', 155), 'Deskripsi pendek.');
  const result = truncateSeoText(`${'kata '.repeat(40)}`, 40);
  assert.ok(Array.from(result).length <= 40);
  assert.ok(!result.includes(' …'));
});

test('productMetaDescription removes emoji and never cuts mid-word', () => {
  const description = 'Aplikasi premium 🚀 dengan fitur lengkap dan tanpa iklan. '.repeat(5);
  const result = productMetaDescription(description);
  assert.ok(Array.from(result).length <= 155);
  assert.ok(!/\p{Extended_Pictographic}/u.test(result));
  assert.ok(!result.includes('?'));
  const body = result.slice(0, -1);
  const nextChar = description.trim()[body.length];
  assert.ok(nextChar === undefined || nextChar === ' ' || result.endsWith('…'));
});

test('appMetaDescription uses a per-app template with version, size and highlight', () => {
  const app = { name: 'Alight Motion', version: '5.0.2', sizeMb: 120, highlight: 'Pro unlocked, tanpa watermark', description: 'lain' };
  const id = appMetaDescription(app, 'id');
  assert.equal(id, 'Download Alight Motion mod versi 5.0.2, 120 MB — Pro unlocked, tanpa watermark.');
  const en = appMetaDescription(app, 'en');
  assert.equal(en, 'Download Alight Motion mod version 5.0.2, 120 MB — Pro unlocked, tanpa watermark.');
  assert.ok(Array.from(appMetaDescription({ ...app, highlight: 'x'.repeat(300) }, 'id')).length <= 155);
});

test('socialImage keeps https and local paths, rejects unsafe values', () => {
  assert.equal(socialImage('https://docku.web.id/icon.png'), 'https://docku.web.id/icon.png');
  assert.equal(socialImage('/catalog/icon.png'), '/catalog/icon.png');
  assert.equal(socialImage('http://docku.web.id/icon.png'), '/og-image.png');
  assert.equal(socialImage('//evil.example/icon.png'), '/og-image.png');
  assert.equal(socialImage('javascript:alert(1)'), '/og-image.png');
  assert.equal(socialImage(null), '/og-image.png');
});

test('serializeJsonLd escapes script-breaking characters', () => {
  const output = serializeJsonLd({ name: '</script><script>alert(1)</script>', amp: 'a&b' });
  assert.ok(!output.includes('</script>'));
  assert.ok(!output.includes('<'));
  assert.ok(output.includes('\\u003c/script\\u003e'));
  assert.ok(output.includes('\\u0026'));
});

test('structured data builders produce valid schema shapes', () => {
  const home = homeJsonLd();
  assert.deepEqual(home['@graph'].map((item) => item['@type']), ['WebSite', 'Organization']);

  const app = appJsonLd({
    name: 'Alight Motion', version: '5.0.2', sizeMb: 120, kind: 'app', highlight: 'Pro unlocked',
    description: 'desc', developer: 'Alight Creative', icon: 'https://docku.web.id/icon.png', banner: '',
  }, 'https://zenxofc.my.id/alight-motion', 'id', { average: 4.5, count: 10 });
  assert.equal(app['@type'], 'SoftwareApplication');
  assert.equal(app.operatingSystem, 'Android');
  assert.equal(app.aggregateRating.ratingValue, 4.5);

  const noRating = appJsonLd({
    name: 'X', version: '1', sizeMb: 1, kind: 'game', highlight: '', description: 'desc', developer: '', icon: '', banner: '',
  }, 'https://zenxofc.my.id/x');
  assert.equal(noRating.applicationCategory, 'GameApplication');
  assert.equal(noRating.aggregateRating, undefined);

  const product = productJsonLd({ name: 'Paket', slug: 'paket', description: 'Deskripsi', price: 15000, icon_url: null });
  assert.equal(product['@type'], 'Product');
  assert.equal(product.offers.priceCurrency, 'IDR');
  assert.equal(product.offers.price, 15000);
  assert.equal(product.url, 'https://zenxofc.my.id/products/paket');

  const faq = faqJsonLd([{ q: 'Q?', a: 'A.' }]);
  assert.equal(faq['@type'], 'FAQPage');
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, 'A.');
});
