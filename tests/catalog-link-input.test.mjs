import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogLinksChanged } from '../src/lib/catalog-link-input.ts';

const saved = { free_url: 'https://sfl.gl/original', vip_url: 'https://www.mediafire.com/file/original' };

test('metadata edits preserve unchanged legacy link values', () => {
  const fields = new FormData();
  fields.set('freeLink', saved.free_url);
  fields.set('vipLink', saved.vip_url);
  fields.set('name', 'Updated title');
  assert.equal(catalogLinksChanged(fields, saved), false);
});

test('adding, replacing, or clearing either link requests MFA', () => {
  for (const [key, value] of [['freeLink', 'https://sfl.gl/new'], ['vipLink', 'https://www.mediafire.com/file/new'], ['freeLink', ''], ['vipLink', '']]) {
    const fields = new FormData();
    fields.set('freeLink', saved.free_url);
    fields.set('vipLink', saved.vip_url);
    fields.set(key, value);
    assert.equal(catalogLinksChanged(fields, saved), true);
  }
  assert.equal(catalogLinksChanged(new FormData(), { free_url: null, vip_url: null }), false);
});
