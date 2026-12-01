import 'server-only';
import { createBackendClient } from './backend';

// Pass only verified Auth user and session IDs, never caller IDs from request input.
export async function resolveAppDownload(slug: string, userId: string, sessionId: string, releaseId: string | null) {
  const supabase = createBackendClient();
  if (!supabase) return { unavailable: true as const };

  const { data, error } = await supabase.rpc('resolve_app_release_download', {
    app_slug: slug, release_id: releaseId, caller_id: userId, caller_session_id: sessionId,
  });
  if (error) return { unavailable: true as const };

  const download = data?.[0];
  return {
    unavailable: false as const,
    download,
    async signLegacyApk() {
      if (!download?.object_path) return undefined;
      const { data } = await supabase.storage.from('apks').createSignedUrl(download.object_path, 60, { download: true });
      return data?.signedUrl;
    },
  };
}
