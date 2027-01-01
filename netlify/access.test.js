// Run with: node --test netlify/access.test.js
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import access, { config } from './edge-functions/access.js';
import { WORDMARK } from './wordmark.js';

const KEY = 'dummy-key-for-tests';
const COOKIE = '__Host-shop-access';

// What Netlify passes in, faked. Returns undefined when the function lets the request through to the shop.
function visit(path, { deploy = 'production', env = {}, cookie, method = 'GET' } = {}) {
  globalThis.Netlify = { env: { get: (name) => env[name] } };
  return access(new Request(`https://shop.example${path}`, { method }), {
    deploy: { context: deploy },
    cookies: { get: (name) => (name === COOKIE ? cookie : undefined) },
  });
}

async function cookieFor(key) {
  const response = await visit(`/?access=${key}`, { env: { SHOP_ACCESS_KEY: key } });
  return response.headers.get('set-cookie').match(/^__Host-shop-access=([^;]+);/)[1];
}

async function assertHidden(response, status = 200) {
  assert.ok(response, 'the shop was shown');
  assert.equal(response.status, status);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  assert.equal(response.headers.get('set-cookie'), null);
  const html = await response.text();
  assert.match(html, /<title>Locomobile<\/title>/);
  assert.doesNotMatch(html, /<script|\/assets\/|\/models\/|shop/i);
}

test('production hides every page', async () => {
  for (const path of ['/', '/cart', '/products/123', '/order-confirmation', '/cookies', '/country', '/nope']) {
    await assertHidden(await visit(path, { env: { SHOP_ACCESS_KEY: KEY } }));
  }
});

test('production hides every file, with a 404', async () => {
  const files = ['/index.html', '/assets/index-abc.js', '/models/disc.glb', '/favicon.ico', '/robots.txt', '/sitemap.xml',
    '/email/other.png', '/email/radio-tower.png/x.js', '/EMAIL/radio-tower.png'];
  for (const path of files) await assertHidden(await visit(path), 404);
});

test('the email pictures and the tab icon stay public', async () => {
  assert.equal(await visit('/email/wordmark.png'), undefined);
  assert.equal(await visit('/email/radio-tower.png'), undefined);
  assert.equal(await visit('/vinyl-icon.png'), undefined);
});

test('previews and local development show the shop, and the loading screen on request', async () => {
  for (const deploy of ['deploy-preview', 'dev']) {
    assert.equal(await visit('/', { deploy }), undefined);
    assert.equal(await visit('/assets/index-abc.js', { deploy }), undefined);
    await assertHidden(await visit('/?loading-screen', { deploy }));
  }
});

test('any other deploy context is hidden', async () => {
  for (const deploy of ['branch-deploy', 'something-new', null]) await assertHidden(await visit('/', { deploy }));
});

test('only SHOP_LIVE=true opens the shop to everyone', async () => {
  assert.equal(await visit('/', { env: { SHOP_LIVE: 'true' } }), undefined);
  for (const SHOP_LIVE of [undefined, '', 'false', 'TRUE', '1', 'true ']) {
    await assertHidden(await visit('/', { env: { SHOP_LIVE } }));
  }
});

test('the right key sets a cookie and redirects without the key', async () => {
  const response = await visit(`/products/1?access=${KEY}&size=M`, { env: { SHOP_ACCESS_KEY: KEY } });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), 'https://shop.example/products/1?size=M');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /; Path=\/; Max-Age=7776000; HttpOnly; Secure; SameSite=Lax$/);
  assert.ok(!cookie.includes(KEY));
});

test('the cookie opens every path, until the key changes', async () => {
  const cookie = await cookieFor(KEY);
  for (const path of ['/', '/order-confirmation?session_id=x', '/assets/index-abc.js', '/country']) {
    assert.equal(await visit(path, { cookie, env: { SHOP_ACCESS_KEY: KEY } }), undefined);
  }
  await assertHidden(await visit('/', { cookie, env: { SHOP_ACCESS_KEY: 'dummy-key-two' } }));
  await assertHidden(await visit('/', { cookie }));
});

test('a wrong key or a forged cookie gets the ordinary loading screen', async () => {
  const env = { SHOP_ACCESS_KEY: KEY };
  for (const path of ['/?access=wrong', '/?access=', '/?access']) await assertHidden(await visit(path, { env }));
  for (const cookie of ['', KEY, 'true', 'undefined']) await assertHidden(await visit('/', { env, cookie }));
});

test('without a key set, nobody gets in', async () => {
  const cookie = await cookieFor('undefined');
  for (const SHOP_ACCESS_KEY of [undefined, '', '  ']) {
    const env = { SHOP_ACCESS_KEY };
    for (const path of ['/?access=', '/?access=undefined', '/?access=%20%20']) {
      await assertHidden(await visit(path, { env, cookie }));
    }
  }
});

test('POST is hidden too, and HEAD has no body', async () => {
  await assertHidden(await visit('/cart', { method: 'POST' }));
  const head = await visit('/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('it runs before the other functions on every path, and fails closed', async () => {
  assert.equal(readdirSync(new URL('./edge-functions/', import.meta.url)).sort()[0], 'access.js');
  assert.deepEqual(config, { path: '/*', onError: 'fail' });
  // A missing context throws, and Netlify then shows its error page.
  await assert.rejects(access(new Request('https://shop.example/'), {}));
});

test('the inlined wordmark matches the picture in the shop', () => {
  const file = readFileSync(new URL('../src/assets/images/locomobile-title.png', import.meta.url));
  assert.equal(WORDMARK, `data:image/png;base64,${file.toString('base64')}`);
});
