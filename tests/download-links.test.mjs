import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeDownloadLink } from '../src/lib/download-links.ts';

function withFreeHosts(hosts, run) {
  const previous = process.env.DOWNLOAD_FREE_HOSTS;
  if (hosts === undefined) delete process.env.DOWNLOAD_FREE_HOSTS;
  else process.env.DOWNLOAD_FREE_HOSTS = hosts;
  try {
    run();
  } finally {
    if (previous === undefined) delete process.env.DOWNLOAD_FREE_HOSTS;
    else process.env.DOWNLOAD_FREE_HOSTS = previous;
  }
}

test('Free accepts SFL and Move2Link by default', () => {
  withFreeHosts(undefined, () => {
    for (const link of ['https://sfl.gl/release?ref=zen', 'https://move2link.co/7e9a74a']) {
      assert.equal(normalizeDownloadLink(link, 'Free'), link);
    }
  });
});

test('Free enforces HTTPS and exact approved hosts', () => {
  withFreeHosts(undefined, () => {
    for (const link of [
      'http://move2link.co/release',
      'https://move2link.com/release',
      'https://www.move2link.com/release',
      'https://move2link.co.example.org/release',
      'https://dashboard.move2link.co/release',
      'https://move2link.co:8443/release',
      'https://user@move2link.co/release',
      'https://mediafire.com/file',
    ]) {
      assert.throws(() => normalizeDownloadLink(link, 'Free'));
    }
  });
});

test('explicit Free configuration replaces defaults and can disable external links', () => {
  withFreeHosts('sfl.gl, links.example.org', () => {
    assert.equal(normalizeDownloadLink('https://links.example.org/release', 'Free'), 'https://links.example.org/release');
    assert.throws(() => normalizeDownloadLink('https://move2link.co/release', 'Free'));
  });
  withFreeHosts('', () => {
    assert.equal(normalizeDownloadLink('', 'Free'), null);
    assert.throws(() => normalizeDownloadLink('https://sfl.gl/release', 'Free'));
  });
});

test('VIP still only accepts MediaFire, even with a custom Free configuration', () => {
  withFreeHosts('sfl.gl,move2link.co,mediafire.com,www.mediafire.com', () => {
    for (const host of ['mediafire.com', 'www.mediafire.com']) {
      const link = `https://${host}/file`;
      assert.equal(normalizeDownloadLink(link, 'VIP'), link);
      assert.throws(() => normalizeDownloadLink(link, 'Free'));
    }
    assert.throws(() => normalizeDownloadLink('https://move2link.co/release', 'VIP'));
  });
});
