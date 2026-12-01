export type AppRelease = {
  id: string;
  version: string;
  label: string;
  publishedAt: string;
  initial: boolean;
};

export type AppReleases = Record<string, AppRelease[] | undefined>;

export function appDownloadPath(slug: string, releaseId?: string) {
  return `/download/${encodeURIComponent(slug)}${releaseId ? `?release=${encodeURIComponent(releaseId)}` : ''}`;
}
