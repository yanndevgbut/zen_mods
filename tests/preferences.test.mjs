import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isLanguage, isTheme, parsePreferences } from '../src/lib/preferences.ts';
import { getStoreCopy } from '../src/components/catalog/store-copy.ts';

test('missing or invalid preferences fall back to Indonesian and dark independently', () => {
  assert.deepEqual(parsePreferences(undefined, undefined), { language: 'id', theme: 'dark' });
  assert.deepEqual(parsePreferences('fr', 'light'), { language: 'id', theme: 'light' });
  assert.deepEqual(parsePreferences('en', 'system'), { language: 'en', theme: 'dark' });
  assert.equal(isLanguage(new Blob(['en'])), false);
  assert.equal(isTheme(null), false);
});

test('both languages work with either theme', () => {
  for (const language of ['id', 'en']) {
    for (const theme of ['dark', 'light']) {
      assert.deepEqual(parsePreferences(language, theme), { language, theme });
    }
  }
  assert.equal(getStoreCopy('id').settings, 'Pengaturan');
  assert.equal(getStoreCopy('en').settings, 'Settings');
  assert.deepEqual(Object.keys(getStoreCopy('id')), Object.keys(getStoreCopy('en')));
});
