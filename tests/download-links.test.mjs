import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeDownloadLink } from '../src/lib/download-links.ts';

test('accepts public HTTPS file hosts, shortlinks and custom domains', () => {
  for (const url of [
    'https://drive.google.com/file/d/example/view?usp=sharing',
    'https://mega.nz/file/example#key',
    'https://www.dropbox.com/scl/fi/example?dl=1',
    'https://www.mediafire.com/file/example',
    'https://move2link.co/release',
    'https://sfl.gl/release',
    'https://downloads.example.org:8443/release',
  ]) assert.equal(normalizeDownloadLink(url), url);
  assert.equal(normalizeDownloadLink(' HTTPS://bücher.de/release '), 'https://xn--bcher-kva.de/release');
  assert.equal(normalizeDownloadLink('  '), null);
});

test('rejects non-HTTPS, private destination forms and malformed URLs', () => {
  for (const url of [
    'http://downloads.example.org/file', '//downloads.example.org/file', 'javascript:alert(1)',
    'https:///downloads.example.org', 'https://user:password@downloads.example.org/',
    'https://downloads.example.org\\@other.example.org', 'https://downloads.example.org/a b',
    'https://downloads.example.org./file', 'https://localhost/', 'https://sub.localhost/',
    'https://intranet/', 'https://site.internal/', 'https://site.local/', 'https://site.home.arpa/',
    'https://10.0.0.1/', 'https://192.168.1.1/', 'https://127.1/', 'https://0x7f000001/',
    'https://[::1]/', 'https://[::ffff:192.168.0.1]/', 'https://8.8.8.8/',
    `https://downloads.example.org/${'a'.repeat(2048)}`, `https://downloads.example.org/${'é'.repeat(500)}`,
  ]) assert.throws(() => normalizeDownloadLink(url), url);
});
