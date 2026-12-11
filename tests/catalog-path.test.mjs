import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogAppPath, isCatalogSlug, isReservedCatalogSlug, newCatalogSlug } from '../src/lib/catalog-path.ts';

test('normal apps use their stored slug at the root', () => {
  assert.equal(catalogAppPath('hypeframe'), '/hypeframe');
  assert.equal(catalogAppPath('hypeframe-1234'), '/hypeframe-1234');
  assert.equal(newCatalogSlug('Hýpe Frame!'), 'hype-frame');
});

test('reserved paths stay reserved without stranding existing apps', () => {
  for (const slug of ['admin', 'apps', 'auth', 'download', 'login', 'request', 'vip']) {
    assert.equal(isReservedCatalogSlug(slug), true);
    assert.equal(catalogAppPath(slug), `/apps/${slug}`);
    assert.equal(newCatalogSlug(slug), `${slug}-mod`);
  }
});

test('catalog slugs match stored format and length', () => {
  for (const slug of ['', 'a'.repeat(121), 'HypeFrame', 'a--b', 'a/b', '%2Fadmin', '-app', 'app-']) {
    assert.equal(isCatalogSlug(slug), false, slug);
  }
  assert.equal(isCatalogSlug('a'.repeat(120)), true);
  assert.equal(isCatalogSlug('app-123'), true);
});
