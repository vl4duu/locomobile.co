// Run with: node --test netlify/seo.test.js
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';

import seo, { config } from './edge-functions/seo.js';
import { paragraphs, shorten } from './seo-html.js';

const INDEX = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const NASTY = 'Tee "$&" <script>alert(1)</script> & </script>\'s';

const GIFT = { name: 'Gift packaging option', type: 'shape', values: [{ id: 21, title: 'With' }, { id: 22, title: 'Without' }] };
const tee = {
  id: 'tee1',
  title: NASTY,
  description: '<p>Soft &amp; warm.</p><p></p><p>- 100% cotton<br>- &lt;b&gt; <img src=x onerror=alert(1)></p>',
  options: [{ name: 'Sizes', type: 'size', values: [{ id: 1, title: 'S' }, { id: 2, title: 'M' }, { id: 3, title: 'L' }] }, GIFT],
  variants: [
    { id: 101, price: 2000, is_enabled: true, is_default: true, options: [22, 1] },
    { id: 102, price: 2550, is_enabled: true, options: [2, 22] },
    { id: 103, price: 9999, is_enabled: true, options: [2, 21] },
    { id: 104, price: 100, is_enabled: false, options: [3, 22] },
  ],
  images: [
    { src: 'https://img.example/side.jpg?a=1&b=2', variant_ids: [101, 102], is_default: false },
    { src: 'https://img.example/front.jpg', variant_ids: [101], is_default: true },
  ],
};
const soldOut = {
  ...tee, id: 'gone1', title: 'Sold out cap', description: null,
  variants: tee.variants.map((v) => ({ ...v, is_enabled: false })),
};

// The API, faked: path → [status, body], or a function that returns it.
let api;
let calls;
beforeEach(() => {
  const priced = (product, currency, decimals) => [200, { ...product, currency, decimals }];
  api = {
    '/api/storefront?country=GB': [200, { currency: 'gbp' }],
    '/api/storefront?country=US': [200, { currency: 'usd' }],
    '/api/storefront?country=JP': [200, { currency: 'jpy' }],
    '/api/products': [200, { data: [tee, soldOut], last_page: 1 }],
    '/api/products/tee1?currency=usd': priced(tee, 'usd', 2),
    '/api/products/tee1?currency=gbp': priced(tee, 'gbp', 2),
    '/api/products/tee1?currency=jpy': priced(tee, 'jpy', 0),
    '/api/products/gone1?currency=usd': priced(soldOut, 'usd', 2),
  };
  calls = [];
  delete globalThis.caches;
  globalThis.fetch = async (url) => {
    const path = url.slice(new URL(url).origin.length);
    calls.push(path);
    const answer = await (typeof api[path] === 'function' ? api[path]() : api[path] ?? [500, { error: '404 Client Error' }]);
    return Response.json(answer[1], { status: answer[0] });
  };
  console.error = () => {};
});

function fakeCache() {
  const kept = new Map();
  globalThis.caches = {
    open: async () => ({
      match: async (url) => {
        const response = kept.get(url)?.clone();
        if (!response) return undefined;
        const maxAge = Number(response.headers.get('cache-control').match(/max-age=(\d+)/)[1]);
        const { at } = await response.clone().json();
        return Date.now() - at < maxAge * 1000 ? response : undefined;
      },
      put: async (url, response) => void kept.set(url, response),
    }),
  };
  return kept;
}

async function visit(path, { country = 'US', method = 'GET', file } = {}) {
  const waiting = [];
  const response = await seo(new Request(`https://copy.example${path}`, { method }), {
    geo: { country: { code: country } },
    waitUntil: (promise) => waiting.push(promise),
    next: async () =>
      file ?? new Response(INDEX, { headers: { 'content-type': 'text/html; charset=UTF-8', etag: '"x"' } }),
  });
  const html = await response.text();
  const data = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
  return { response, html, data: data && JSON.parse(data), title: html.match(/<title>(.*?)<\/title>/)?.[1], waiting };
}

const failures = {
  'an error': () => [500, { error: 'boom' }],
  'not JSON': () => [200, null],
  'no connection': () => { throw new TypeError('fetch failed'); },
  'no answer': () => new Promise((resolve) => setTimeout(resolve, 2600, [200, tee])),
};

test('a product page has its own tags, text and picture', async () => {
  const { response, html, title } = await visit('/products/tee1?phone=2&x=1');
  assert.equal(response.status, 200);
  assert.equal(title, 'Tee &quot;$&amp;&quot; &lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;/script&gt;&#39;s | Locomobile');
  assert.match(html, /<meta name="description" content="Soft &amp; warm\. - 100% cotton - &lt;b&gt;">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/locomobile\.co\/products\/tee1">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/img\.example\/side\.jpg\?a=1&amp;b=2">/);
  assert.match(html, /<div id="page-text">.*<h1>Tee .*<\/h1>.*<img src="https:.*<p>- 100% cotton<\/p>/s);
  assert.match(html, /<div id="app"><div id="page-text">/);
  assert.equal(html.match(/<h1/g).length, 1);
  assert.doesNotMatch(html, /alert\(1\)<\/script>|<img src=x|noindex/);
});

test('the price is the one the page shows this visitor', async () => {
  const us = (await visit('/products/tee1')).data;
  assert.equal(us.name, NASTY);
  assert.deepEqual(us.image, ['https://img.example/front.jpg', 'https://img.example/side.jpg?a=1&b=2']);
  // From S to M, without the gift packaging and the size that's sold out.
  assert.deepEqual(us.offers, {
    '@type': 'AggregateOffer', lowPrice: '20.00', highPrice: '25.50', offerCount: 2,
    url: 'https://locomobile.co/products/tee1', priceCurrency: 'USD', availability: 'https://schema.org/InStock',
  });
  const uk = await visit('/products/tee1?phone=2', { country: 'GB' });
  assert.equal(uk.data.offers['@type'], 'Offer');
  assert.equal(uk.data.offers.price, '25.50');
  assert.equal(uk.data.offers.priceCurrency, 'GBP');
  assert.equal(uk.response.headers.get('cache-control'), 'private, no-cache');
  assert.equal(uk.response.headers.get('etag'), null);
  assert.equal((await visit('/products/tee1', { country: 'JP' })).data.offers.lowPrice, '2000');
  assert.equal((await visit('/products/tee1', { country: undefined })).data.offers.priceCurrency, 'USD');
});

test('one country never gets the cached price of another', async () => {
  fakeCache();
  for (const [country, currency] of [['US', 'USD'], ['GB', 'GBP'], ['US', 'USD'], ['GB', 'GBP']]) {
    assert.equal((await visit('/products/tee1', { country })).data.offers.priceCurrency, currency);
  }
  assert.equal(calls.length, 4);
});

test('a currency that is no longer offered falls back to dollars, as on the page', async () => {
  api['/api/products/tee1?currency=gbp'] = [400, { code: 'currency_unavailable' }];
  assert.equal((await visit('/products/tee1', { country: 'GB' })).data.offers.priceCurrency, 'USD');
});

test('a sold-out product says so', async () => {
  const { data, html } = await visit('/products/gone1');
  assert.equal(data.offers.availability, 'https://schema.org/OutOfStock');
  assert.match(html, /content="Sold out cap from Locomobile\."/);
});

test('the home page has its text and a link to every product with something to buy', async () => {
  const { response, html, title, data } = await visit('/?canceled=true');
  assert.equal(response.status, 200);
  assert.equal(title, 'Locomobile | Music and clothing');
  assert.match(html, /<link rel="canonical" href="https:\/\/locomobile\.co\/">/);
  assert.match(html, /<li><a href="\/products\/tee1"><img [^>]*loading="lazy"> Tee &quot;/);
  assert.doesNotMatch(html, /gone1|noindex/);
  assert.equal(html.match(/<h1/g).length, 1);
  assert.equal(data['@type'], 'WebSite');
  assert.ok(html.trimEnd().endsWith('</html>'));
});

test('basket, order confirmation and the coming soon pages are kept out of search engines', async () => {
  for (const path of ['/basket', '/Basket/', '/cart', '/order-confirmation?session_id=x', '/about', '/music']) {
    const { response, html, title } = await visit(path);
    assert.equal(response.status, 200);
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.match(title, /.+ \| Locomobile/);
    assert.doesNotMatch(html, /session_id/);
  }
  assert.doesNotMatch((await visit('/cookies')).html, /noindex/);
  assert.deepEqual(calls, []);
});

test('unknown addresses and products get a 404 that still shows the page', async () => {
  for (const path of ['/nope', '/wp-login.php', '/products', '/products/tee1/x', '/products/%E0', '/constructor', '/products/nope']) {
    const { response, html } = await visit(path);
    assert.equal(response.status, 404, path);
    assert.match(html, /<title>Page not found \| Locomobile<\/title>.*<div id="app"><\/div>.*main\.js/s);
  }
});

test('when the API fails or is slow, product pages are served exactly as they are', async () => {
  for (const [name, fail] of Object.entries(failures)) {
    for (const broken of [['/api/products/tee1?currency=usd', '/api/products'], ['/api/storefront?country=US']]) {
      const before = { ...api };
      for (const path of broken) api[path] = fail;
      const start = Date.now();
      const { response, html } = await visit('/products/tee1');
      assert.equal(response.status, 200, name);
      assert.equal(html, INDEX, name);
      assert.ok(Date.now() - start < 2400, name);
      api = before;
    }
  }
});

test('a product is only missing when the whole list loads without it', async () => {
  for (const list of [[500, {}], [200, { data: [], last_page: 2 }], [200, {}], [200, { data: [{ id: 'nope' }], last_page: 1 }]]) {
    api['/api/products'] = list;
    assert.equal((await visit('/products/nope')).response.status, 200);
  }
});

test('when the API fails or is slow, the home page leaves the products out and the sitemap says try later', async () => {
  for (const fail of Object.values(failures).slice(0, 3)) {
    api['/api/products'] = fail;
    const home = await visit('/');
    assert.equal(home.response.status, 200);
    assert.match(home.html, /<h1>Locomobile: music and clothing<\/h1>/);
    const map = await visit('/sitemap.xml');
    assert.equal(map.response.status, 503);
    assert.equal(map.response.headers.get('cache-control'), 'no-store');
    assert.equal(map.html, '');
  }
  api['/api/products'] = failures['no answer'];
  const start = Date.now();
  assert.match((await visit('/')).html, /<h1>/);
  assert.ok(Date.now() - start < 2400);
});

test('an old product list is used at once and refreshed afterwards, and a failure never replaces it', async () => {
  const kept = fakeCache();
  await visit('/');
  const [key, first] = [...kept][0];
  const old = { ...(await first.json()), at: Date.now() - 60 * 60 * 1000 };
  kept.set(key, Response.json(old, { headers: first.headers }));
  api['/api/products'] = failures['an error'];
  const page = await visit('/');
  assert.match(page.html, /tee1/);
  await Promise.all(page.waiting);
  assert.equal((await kept.get(key).clone().json()).at, old.at);
  api['/api/products'] = [200, { data: [], last_page: 1 }];
  await Promise.all((await visit('/')).waiting);
  assert.doesNotMatch((await visit('/')).html, /tee1/);
});

test('a visit to an unknown product never costs the home page its stored list', async (t) => {
  fakeCache();
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  await visit('/');
  const list = api['/api/products'];
  for (const answer of [list, failures['an error']]) {
    t.mock.timers.tick(2 * 60 * 1000); // Too old for the missing-product check, so it asks again.
    api['/api/products'] = answer;
    const asked = calls.length;
    assert.equal((await visit('/products/nope')).response.status, answer === list ? 404 : 200);
    assert.ok(calls.slice(asked).includes('/api/products'));

    t.mock.timers.tick(10 * 60 * 1000);
    // No answer for 2.6 s: home would lose its products if it had to wait for the API.
    api['/api/products'] = failures['no answer'];
    const start = performance.now();
    assert.match((await visit('/')).html, /tee1/);
    assert.ok(performance.now() - start < 500);
    assert.match((await visit('/sitemap.xml')).html, /tee1/);
  }
});

test('the sitemap lists the home page and the live products only', async () => {
  const { response, html } = await visit('/sitemap.xml');
  assert.match(response.headers.get('content-type'), /^application\/xml/);
  assert.deepEqual([...html.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]), [
    'https://locomobile.co/', 'https://locomobile.co/products/tee1',
  ]);
});

test('files go through untouched, and HEAD has the right status without a body', async () => {
  const file = new Response('User-agent: *', { headers: { 'content-type': 'text/plain' } });
  assert.equal((await visit('/robots.txt', { file })).response, file);
  for (const [path, status] of [['/', 200], ['/products/tee1', 200], ['/nope', 404], ['/products/nope', 404]]) {
    const { response, html } = await visit(path, { method: 'HEAD' });
    assert.equal(response.status, status);
    assert.equal(html, '');
  }
});

test('other methods are left alone', async () => {
  assert.equal(await seo(new Request('https://copy.example/', { method: 'POST' }), {}), undefined);
});

test('descriptions become plain text of a sensible length', () => {
  assert.deepEqual(paragraphs('<p>a&nbsp;b &#39;c&#x27; &rsquo; &bogus;</p><ul><li>d</li></ul>'), ["a b 'c' ’ &bogus;", 'd']);
  const short = shorten('word, '.repeat(50));
  assert.ok(short.length <= 156 && short.endsWith('word…'));
});

// access.js must answer first while the site is hidden. Functions with `cache` run after all others, but
// their stored answers are served without running any function at all.
test('it runs after access.js, is never cached, and fails open', () => {
  const files = readdirSync(new URL('./edge-functions/', import.meta.url)).sort();
  assert.ok(files.indexOf('access.js') < files.indexOf('seo.js'));
  assert.equal(config.cache, undefined);
  assert.equal(config.onError, 'bypass');
});
