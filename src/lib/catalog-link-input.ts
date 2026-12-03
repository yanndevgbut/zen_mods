export function catalogLinkInput(fields: FormData, key: 'freeLink' | 'vipLink'): string | null {
  const value = fields.get(key);
  return typeof value === 'string' && value !== '' ? value : null;
}

export function catalogLinksChanged(fields: FormData, saved: { free_url: string | null; vip_url: string | null }) {
  return catalogLinkInput(fields, 'freeLink') !== saved.free_url || catalogLinkInput(fields, 'vipLink') !== saved.vip_url;
}
