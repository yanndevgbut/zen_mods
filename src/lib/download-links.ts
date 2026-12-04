import { isIP } from 'node:net';

const publicDomain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const localSuffix = /(?:^|\.)(?:localhost|local|localdomain|internal|lan|home|home\.arpa|test|invalid|example|onion)$/;

export function normalizeDownloadLink(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 2048 || !/^https:\/\/[^/?#]/i.test(trimmed) || /[\s\\\u0000-\u001f\u007f]/u.test(trimmed)) {
    throw new Error('URL unduhan tidak valid.');
  }

  const url = new URL(trimmed);
  const host = url.hostname;
  // Validate the hostname only: the server redirects and never fetches the destination.
  if (url.href.length > 2048 || url.protocol !== 'https:' || url.username || url.password
    || host.length > 253 || isIP(host) || !publicDomain.test(host) || localSuffix.test(host)) {
    throw new Error('Link unduhan harus memakai HTTPS dan domain publik.');
  }
  return url.href;
}
