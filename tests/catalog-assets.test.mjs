import assert from 'node:assert/strict';
import test from 'node:test';
import { isCatalogAssetUrl, isCatalogIconUrl, trustedCatalogAsset } from '../src/lib/catalog-assets.ts';

const playIcon = 'https://play-lh.googleusercontent.com/AbC_123-x=w240-h480-rw';

test('Play Store icon URLs work without a file extension or a configured project URL', () => {
  assert.equal(isCatalogAssetUrl(playIcon), true);
  assert.equal(trustedCatalogAsset(playIcon), playIcon);
  assert.equal(trustedCatalogAsset('https://play-lh.googleusercontent.com/AbC_123-x'), 'https://play-lh.googleusercontent.com/AbC_123-x');
});

test('trusted previews reject Play Store pages, lookalike hosts and malformed URLs', () => {
  for (const value of [
    'https://play.google.com/store/apps/details?id=com.example.app',
    'https://play-lh.googleusercontent.com.example.test/abc',
    'http://play-lh.googleusercontent.com/abc',
    'https://play-lh.googleusercontent.com@other.test/abc',
    'https://play-lh.googleusercontent.com:444/abc',
    '//play-lh.googleusercontent.com/abc',
    'https://play-lh.googleusercontent.com/abc%2Fdef',
    'javascript:alert(1)',
  ]) assert.equal(trustedCatalogAsset(value), null, value);
  assert.equal(isCatalogAssetUrl('https://user@example.test/icon.png'), false);
  assert.equal(isCatalogAssetUrl('http://example.test/icon.png'), false);
  assert.equal(isCatalogAssetUrl('http://play-lh.googleusercontent.com/abc'), false);
  assert.equal(isCatalogIconUrl('https://play.google.com/store/apps/details?id=com.example.app'), false);
});

test('legacy local images and valid external icon fields remain compatible', () => {
  assert.equal(trustedCatalogAsset('/catalog/tools/icon.webp'), '/catalog/tools/icon.webp');
  assert.equal(trustedCatalogAsset('/admin/mod-placeholder.svg'), '/admin/mod-placeholder.svg');
  assert.equal(isCatalogAssetUrl('https://example.test/icon.png'), true);
  assert.equal(trustedCatalogAsset('https://example.test/icon.png'), null);
});
