import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mediaFireUploadUrl, uploadToMediaFire, validApkName } from '../src/lib/mediafire-upload.ts';

const uploadHost = 'https://upload.mediafire.com/upload?existing=1';
const account = { email: 'test@example.invalid', password: 'mock-only', folder: 'myfiles' };
const file = { name: 'Contoh.apk', blob: new Blob(['test']), hash: 'a'.repeat(64) };
const json = (data, headers) => Response.json({ response: data }, { headers });

test('validates APK names and only accepts secure MediaFire upload URLs', () => {
  assert.equal(validApkName('Contoh versi 2.APK'), true);
  for (const name of ['.apk', '../test.apk', 'x\\test.apk', 'test\n.apk', 'test.apk.zip']) assert.equal(validApkName(name), false);
  assert.equal(mediaFireUploadUrl(uploadHost).hostname, 'upload.mediafire.com');
  for (const url of ['http://mediafire.com/a', 'https://mediafire.com.example.invalid/a', 'https://evilmediafire.com/a', 'https://user@mediafire.com/a', 'https://mediafire.com:8443/a']) assert.throws(() => mediaFireUploadUrl(url));
});

test('passes the upload token server-side and returns only the share link', async (t) => {
  const responses = [
    json({ session_token: 'session' }, { 'Set-Cookie': 'sid=mock; Path=/; Secure' }),
    json({ action_token: 'action' }), json({ upload_url: { simple: uploadHost } }),
    json({ doupload: { key: 'job' } }), json({ doupload: { quickkey: 'abcdefghi123' } }),
  ];
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => responses.shift());
  const signal = AbortSignal.timeout(5000);
  assert.equal(await uploadToMediaFire(file, account, signal), 'https://www.mediafire.com/file/abcdefghi123');
  assert.equal(fetchMock.mock.callCount(), 5);
  const [url, options] = fetchMock.mock.calls[3].arguments;
  assert.equal(url.searchParams.get('existing'), '1');
  assert.equal(url.searchParams.get('session_token'), 'action');
  assert.equal(options.headers.Cookie, 'sid=mock');
  assert.equal(options.redirect, 'error');
  assert.equal(options.body, file.blob);
});

test('rejects untrusted upstream upload location before sending APK or cookies', async (t) => {
  const responses = [json({ session_token: 'session' }), json({ action_token: 'action' }), json({ upload_url: { simple: 'https://outside.example.invalid/' } })];
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => responses.shift());
  await assert.rejects(uploadToMediaFire(file, account, AbortSignal.timeout(5000)), /upload-url/);
  assert.equal(fetchMock.mock.callCount(), 3);
});
