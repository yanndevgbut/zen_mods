const rasterPath = /^(?:[a-z0-9_-][a-z0-9._-]*\/)*[a-z0-9_-][a-z0-9._-]*\.(?:avif|jpe?g|png|webp)$/i;
const localPrefix = '/catalog/';
const storagePrefix = '/storage/v1/object/public/catalog-assets/';
const localAssets = ['/admin/mod-placeholder.svg', '/zen.svg', '/verified.png'];

export const catalogAssetMaxLength = 2048;
const invalidAsset = /[\s\\\u0000-\u001f\u007f]/u;

export function isCatalogAssetUrl(value: string): boolean {
  if (value.length > catalogAssetMaxLength || invalidAsset.test(value)) return false;
  if (/^\/(?!\/)/.test(value)) return true;
  try {
    const url = new URL(value);
    return /^https:\/\//i.test(value) && url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isCatalogIconUrl(value: string): boolean {
  return isCatalogAssetUrl(value) && (value.startsWith('/') || new URL(value).hostname !== 'play.google.com');
}

export function trustedCatalogAsset(value: string): string | null {
  if (!isCatalogAssetUrl(value)) return null;
  if (/^https:\/\/play-lh\.googleusercontent\.com\/[a-z0-9_-]+(?:=[a-z0-9_-]+)?$/i.test(value)) return value;
  if (localAssets.includes(value) || (value.startsWith(localPrefix) && rasterPath.test(value.slice(localPrefix.length)))) return value;

  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!projectUrl) return null;
  const parts = /^https:\/\/([a-z0-9.-]+)(\/[^?#]*)$/i.exec(value);
  if (!parts || !parts[2].startsWith(storagePrefix) || !rasterPath.test(parts[2].slice(storagePrefix.length))) return null;

  try {
    const project = new URL(projectUrl);
    if (project.protocol !== 'https:' || project.username || project.password || project.port) return null;
    return parts[1].toLowerCase() === project.hostname ? value : null;
  } catch {
    return null;
  }
}
