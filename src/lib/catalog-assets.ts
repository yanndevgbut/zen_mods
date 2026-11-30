const rasterPath = /^(?:[a-z0-9_-][a-z0-9._-]*\/)*[a-z0-9_-][a-z0-9._-]*\.(?:avif|jpe?g|png|webp)$/i;
const localPrefix = '/catalog/';
const storagePrefix = '/storage/v1/object/public/catalog-assets/';
const localAssets = ['/admin/mod-placeholder.svg', '/zen.svg', '/verified.png'];

export function trustedCatalogAsset(value: string): string | null {
  if (value.length > 2048 || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return null;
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
