const privateHost = /^(?:localhost|.*\.local|.*\.localdomain|.*\.internal|.*\.lan|.*\.home|.*\.home\.arpa|.*\.test|.*\.invalid|.*\.example|.*\.onion)$/i;
const privateIp = /^(?:\d{1,3}\.){3}\d{1,3}$|^\[?[0-9a-f:]+\]?$/i;

export function normalizeRequestLink(value: string): string | null {
  if (value.length > 2048 || !/^https:\/\//i.test(value) || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname;
    if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 2048) return null;
    // Validate the hostname only: the server never fetches the destination.
    // Reject IP literals (v4 and bracketed v6) and internal-looking hostnames.
    if (privateHost.test(host) || privateIp.test(host)) return null;
    return url.href;
  } catch { /* Invalid reference URL. */ }
  return null;
}
