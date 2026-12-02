import type { Plan } from '@/types/app';

const defaultFreeHosts = 'sfl.gl,move2link.com,www.move2link.com';

export function normalizeDownloadLink(value: string, plan: Plan): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 2048 || !/^https:\/\//i.test(trimmed) || /[\s\\\u0000-\u001f\u007f]/u.test(trimmed)) throw new Error('URL tidak valid.');
  const url = new URL(trimmed);
  if (url.href.length > 2048 || url.hostname.endsWith('.')) throw new Error('URL tidak valid.');
  const vipHosts = ['mediafire.com', 'www.mediafire.com'];
  const hosts = plan === 'VIP' ? vipHosts : (process.env.DOWNLOAD_FREE_HOSTS ?? defaultFreeHosts).split(',').map((host) => host.trim().toLowerCase()).filter((host) => host && host !== 'mediafire.com' && !host.endsWith('.mediafire.com'));
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !hosts.includes(url.hostname)) {
    throw new Error(plan === 'VIP' ? 'Link VIP harus memakai HTTPS di mediafire.com.' : 'Domain link Free belum diizinkan. Atur DOWNLOAD_FREE_HOSTS di server.');
  }
  return url.href;
}
