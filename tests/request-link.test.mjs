import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeRequestLink } from '../src/lib/request-link.ts';

test('request links must be public HTTPS URLs without credentials', () => {
  assert.equal(normalizeRequestLink('https://play.google.com/store/apps/details?id=com.example'), 'https://play.google.com/store/apps/details?id=com.example');
  for (const value of [
    '',
    'http://play.google.com',
    'https://user:pass@play.google.com',
    'https://localhost/app',
    'https://127.0.0.1/app',
    'https://10.0.0.1/app',
    'https://192.168.1.1/app',
    'https://169.254.1.1/app',
    'https://[::1]/app',
    'https://app.internal/x',
    'https://app.local/x',
    'https://app.onion/x',
    'https://exa mple.com',
    `https://example.com/${'a'.repeat(2100)}`,
  ]) {
    assert.equal(normalizeRequestLink(value), null, value);
  }
});
