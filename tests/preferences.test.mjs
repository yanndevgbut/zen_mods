import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isLanguage, isTheme, parsePreferences } from '../src/lib/preferences.ts';
import { getStoreCopy } from '../src/components/catalog/store-copy.ts';

test('missing or invalid preferences fall back to Indonesian and dark independently', () => {
  assert.deepEqual(parsePreferences(undefined, undefined), { language: 'id', theme: 'dark', featuredAutoplay: true });
  assert.deepEqual(parsePreferences('fr', 'light'), { language: 'id', theme: 'light', featuredAutoplay: true });
  assert.deepEqual(parsePreferences('en', 'system'), { language: 'en', theme: 'dark', featuredAutoplay: true });
  assert.equal(isLanguage(new Blob(['en'])), false);
  assert.equal(isTheme(null), false);
});

test('featured autoplay is on by default and respects the off cookie', () => {
  for (const value of [undefined, null, 'on', 'invalid']) {
    assert.equal(parsePreferences('id', 'dark', value).featuredAutoplay, true);
  }
  assert.equal(parsePreferences('en', 'light', 'off').featuredAutoplay, false);
});

test('both languages work with either theme', () => {
  for (const language of ['id', 'en']) {
    for (const theme of ['dark', 'light']) {
      assert.deepEqual(parsePreferences(language, theme), { language, theme, featuredAutoplay: true });
    }
  }
  assert.equal(getStoreCopy('id').settings, 'Pengaturan');
  assert.equal(getStoreCopy('en').settings, 'Settings');
  assert.deepEqual(Object.keys(getStoreCopy('id')), Object.keys(getStoreCopy('en')));
});
