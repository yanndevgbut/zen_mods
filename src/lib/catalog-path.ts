const reservedSlugs = new Set(['admin', 'apps', 'auth', 'download', 'login', 'request', 'vip']);

export function isCatalogSlug(slug: string) {
  return slug.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function isReservedCatalogSlug(slug: string) {
  return reservedSlugs.has(slug);
}

export function catalogAppPath(slug: string) {
  return `${isReservedCatalogSlug(slug) ? '/apps/' : '/'}${encodeURIComponent(slug)}`;
}

export function newCatalogSlug(name: string) {
  const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 100).replace(/-$/, '') || 'mod';
  return isReservedCatalogSlug(slug) ? `${slug}-mod` : slug;
}
