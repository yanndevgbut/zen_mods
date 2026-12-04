import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseExpectedPlan, resolveDownloadPlan } from '../src/lib/download-plan.ts';
import { appDownloadPath } from '../src/types/app-release.ts';

const version = 'a0493747-2fed-44f3-906f-38b708cbcef8';

test('download URLs keep the selected version and expected plan', () => {
  assert.equal(appDownloadPath('example-app', version, 'VIP'), `/download/example-app?release=${version}&plan=VIP`);
  assert.equal(appDownloadPath('example-app'), '/download/example-app');
  assert.equal(parseExpectedPlan([]), null);
  assert.equal(parseExpectedPlan(['VIP']), 'VIP');
  assert.equal(parseExpectedPlan(['Free']), 'Free');
  for (const query of [[''], ['vip'], ['Free', 'VIP']]) assert.equal(parseExpectedPlan(query), 'invalid');
});

test('unknown and stale plans never supply a download plan', () => {
  assert.equal(resolveDownloadPlan('VIP', 'Free'), 'changed');
  assert.equal(resolveDownloadPlan('Free', 'VIP'), 'changed');
  assert.equal(resolveDownloadPlan(null, undefined), 'unavailable');
  assert.equal(resolveDownloadPlan('VIP', null), 'unavailable');
  assert.equal(resolveDownloadPlan('Free', 'Free'), 'Free');
  assert.equal(resolveDownloadPlan(null, 'VIP'), 'VIP');
});
