import { setTimeout as wait } from 'node:timers/promises';

const base = 'https://www.mediafire.com';
const api = `${base}/api/1.5`;
export const maxApkBytes = 50 * 1024 * 1024;
export const stagingBucket = 'mediafire-staging';

export function validApkName(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 160 && /^.+\.apk$/i.test(value) && !/[\\/\p{C}]/u.test(value);
}

export function mediaFireUploadUrl(value: unknown) {
  if (typeof value !== 'string') throw new Error('upload-url');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
      !(url.hostname === 'mediafire.com' || url.hostname.endsWith('.mediafire.com'))) throw new Error('upload-url');
  return url;
}

function form(fields: Record<string, string>) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  return body;
}

type UploadResponse = {
  result?: string;
  session_token?: string;
  action_token?: string;
  upload_url?: { simple?: string };
  doupload?: { key?: string; quickkey?: string };
};

async function post(url: string | URL, body: BodyInit, signal: AbortSignal, headers: Record<string, string> = {}) {
  const response = await fetch(url, {
    method: 'POST', body, signal, redirect: 'error', cache: 'no-store',
    headers: { ...headers, 'User-Agent': 'okhttp/4.12.0' },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('upstream-http');
  }
  const data = (await response.json())?.response as UploadResponse | undefined;
  if (!data || String(data.result).toLowerCase() === 'error') throw new Error('upstream-response');
  return { data, cookies: response.headers.getSetCookie().map((value) => value.split(';', 1)[0]).join('; ') };
}

export async function uploadToMediaFire(
  file: { name: string; blob: Blob; hash: string },
  account: { email: string; password: string; folder: string },
  signal: AbortSignal,
) {
  const login = await post(`${base}/application/login.php`, form({
    email: account.email, password: account.password, return_user_cookie: 'true', remember: 'true',
  }), signal);
  const session = login.data.session_token;
  if (typeof session !== 'string' || !session) throw new Error('login');
  const headers: Record<string, string> = login.cookies ? { Cookie: login.cookies } : {};
  const { data } = await post(`${api}/user/get_action_token.php`, form({
    type: 'upload', lifespan: '1440', response_format: 'json', session_token: session,
  }), signal, headers);
  const token = data.action_token;
  if (typeof token !== 'string' || !token) throw new Error('action-token');
  const { data: check } = await post(`${api}/upload/check.php`, form({
    uploads: JSON.stringify([{ filename: file.name, folder_key: account.folder, size: file.blob.size, hash: file.hash, resumable: 'yes', preemptive: 'yes' }]),
    response_format: 'json', session_token: token,
  }), signal, headers);
  const url = mediaFireUploadUrl(check.upload_url?.simple);
  url.searchParams.set('folder_key', account.folder);
  url.searchParams.set('response_format', 'json');
  url.searchParams.set('session_token', token);
  const { data: upload } = await post(url, file.blob, signal, {
    ...headers, 'x-filesize': String(file.blob.size), 'x-filehash': file.hash,
    'x-filename': encodeURIComponent(file.name), 'Content-Type': 'application/octet-stream',
  });
  const key = upload.doupload?.key;
  if (typeof key !== 'string' || !key) throw new Error('upload-key');
  for (let attempt = 0; attempt < 12; attempt++) {
    if (attempt) await wait(1500, undefined, { signal });
    const { data: poll } = await post(`${api}/upload/poll_upload.php`, form({
      key, response_format: 'json', session_token: token,
    }), signal, headers);
    const quickKey = poll.doupload?.quickkey;
    if (typeof quickKey === 'string' && /^[a-z0-9]{6,32}$/i.test(quickKey)) return `${base}/file/${quickKey}`;
  }
  throw new Error('poll-timeout');
}
