export type AppRelease = {
  id: string;
  version: string;
  label: string;
  publishedAt: string;
  initial: boolean;
  uploaderDisplayName: string | null;
};

export type AppReleases = Record<string, AppRelease[] | undefined>;

export function appDownloadPath(slug: string, releaseId?: string) {
  const query = new URLSearchParams();
  if (releaseId) query.set('release', releaseId);
  return `/download/${encodeURIComponent(slug)}${query.size ? `?${query}` : ''}`;
}
