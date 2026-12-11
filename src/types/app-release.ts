export type AppRelease = {
  id: string;
  version: string;
  label: string;
  publishedAt: string;
  initial: boolean;
  uploaderDisplayName: string | null;
};

export type AppReleases = Record<string, AppRelease[] | undefined>;

export function appDownloadPath(slug: string, releaseId?: string, expectedPlan?: 'Free' | 'VIP') {
  const query = new URLSearchParams();
  if (releaseId) query.set('release', releaseId);
  if (expectedPlan) query.set('plan', expectedPlan);
  return `/download/${encodeURIComponent(slug)}${query.size ? `?${query}` : ''}`;
}
