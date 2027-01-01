// Adds each page's title, description, text, links and product data to the HTML as it's served, for search
// engines and link previews. See "Search engines" in the README.
//
// Everyone gets the same HTML: never check for crawlers here. Runs after access.js, which answers every
// request itself while the site is hidden. Leave `cache` out of the config: prices differ by country.
import { cardSummary, initialSelection, offeredVariants, selectionImages } from '../../src/domain/variant.js';
import { HOME_HEADING, NOT_FOUND_TITLE, cleanPath, pageMeta, productTitle } from '../../src/domain/pageMeta.js';
import { isClientProcessable } from '../../src/utils/imageProcessing.js';
import {
  SITE_DATA, escapeHtml, headTags, homeText, paragraphs, productData, productText, shorten, sitemap,
} from '../seo-html.js';
import { shopApi } from '../shop-api.js';

// The longest a page waits for the API. After that it's served without the extras.
const PAGE_WAIT_MS = 2000;
const SITEMAP_WAIT_MS = 8000;

const MINUTE = 60;
const WEEK = 7 * 24 * 60 * 60;

export default async (request, context) => {
  // Not in the config below: Netlify refuses HEAD in its `method` setting.
  if (!['GET', 'HEAD'].includes(request.method)) return;
  const url = new URL(request.url);
  if (url.pathname === '/sitemap.xml') return sitemapResponse(request, context);

  const productId = productIdFrom(url.pathname);
  // Started before the HTML arrives, so the two waits overlap.
  const product = productId && loadProduct(productId, url, context);

  const response = await context.next();
  // Real files (pictures, robots.txt) and redirects go through untouched.
  const isPage = response.status === 200 && response.headers.get('content-type')?.startsWith('text/html');
  if (!isPage) return response;

  if (productId) {
    const found = await product;
    if (found === 'unknown') return notFound(request, response);
    return found ? pageResponse(request, response, found) : response;
  }

  // index.html is the home page under another name.
  const path = url.pathname === '/index.html' ? '/' : cleanPath(url.pathname);
  const meta = pageMeta(path);
  if (!meta) return notFound(request, response);
  if (path !== '/') return pageResponse(request, response, { meta: { ...meta, path } });
  return pageResponse(request, response, {
    meta: { ...meta, path, data: SITE_DATA },
    text: loadHome(meta, context),
  });
};

function productIdFrom(pathname) {
  const [, id] = pathname.match(/^\/products\/([^/]+)\/?$/i) ?? [];
  try {
    return id && decodeURIComponent(id);
  } catch {
    return undefined;
  }
}

// A product's tags and text, 'unknown' when it doesn't exist, or null when the API can't tell us in time.
async function loadProduct(id, url, context) {
  try {
    const options = { context, deadline: Date.now() + PAGE_WAIT_MS, freshFor: MINUTE };
    const path = `/api/products/${encodeURIComponent(id)}`;

    // The same steps as src/storefront.js, so the price below is the one the page shows this visitor.
    const country = context.geo?.country?.code ?? '';
    let currency = 'usd';
    if (/^[a-z]{2}$/i.test(country)) {
      const storefront = await shopApi(`/api/storefront?country=${country}`, { ...options, freshFor: 10 * MINUTE });
      if (storefront?.status !== 200) return null;
      currency = storefront.body.currency || 'usd';
    }
    let answer = await shopApi(`${path}?currency=${encodeURIComponent(currency)}`, options);
    if (answer?.status === 400 && answer.body?.code === 'currency_unavailable') {
      answer = await shopApi(`${path}?currency=usd`, options);
    }
    if (!answer) return null;
    if (answer.status !== 200) return (await isMissing(id, answer, options)) ? 'unknown' : null;

    return describeProduct(answer.body, url);
  } catch (error) {
    console.error('seo: product skipped:', error);
    return null;
  }
}

// The API answers 500 both for a product that doesn't exist and when something is broken. So a product
// only counts as missing when the full list loads and it isn't there.
async function isMissing(id, answer, options) {
  if (answer.status === 404) return true;
  // Never judged by an old list: a new product wouldn't be in it. `keepFor` is the one listProducts() uses.
  const list = await shopApi('/api/products', { ...options, keepFor: WEEK });
  return (
    list?.status === 200 &&
    Array.isArray(list.body.data) &&
    list.body.last_page === 1 &&
    !list.body.data.some((product) => product.id === id)
  );
}

function describeProduct(product, url) {
  const path = `/products/${encodeURIComponent(product.id)}`;
  const selection = initialSelection(product, Number(url.searchParams.get('phone') ?? NaN));
  const images = selectionImages(product, selection).map((image) => image.src);
  const lines = paragraphs(product.description);
  const description = shorten(lines.join(' ') || `${product.title} from Locomobile.`);
  return {
    meta: {
      title: productTitle(product),
      description,
      path,
      image: images[0],
      type: 'product',
      data: productData({ product, variants: offeredVariants(product, selection), images, description, path }),
    },
    text: productText({ product, image: images[0], lines }),
    // Holds a price in this visitor's currency.
    personal: true,
  };
}

async function loadHome(meta, context) {
  let products = [];
  try {
    products = (await listProducts(context, PAGE_WAIT_MS)) ?? [];
  } catch (error) {
    console.error('seo: products left out of the home page:', error);
  }
  return homeText({ heading: HOME_HEADING, description: meta.description, products });
}

// The products on the home page. An old list is fine here, because it has no prices: it's refreshed for
// the next visitor. Null when there's no list at all.
async function listProducts(context, waitMs) {
  const list = await shopApi('/api/products', {
    context, deadline: Date.now() + waitMs, freshFor: 5 * MINUTE, staleFor: WEEK,
  });
  if (list?.status !== 200) return null;
  return list.body.data.flatMap((product) => {
    const summary = cardSummary(product, isClientProcessable);
    return summary ? [{ id: product.id, title: product.title, image: summary.image }] : [];
  });
}

async function sitemapResponse(request, context) {
  const products = await listProducts(context, SITEMAP_WAIT_MS).catch(() => null);
  // A sitemap without the products would tell search engines they're gone. This one makes them try later.
  if (!products) return new Response(null, { status: 503, headers: { 'cache-control': 'no-store' } });
  const paths = ['/', ...products.map(({ id }) => `/products/${encodeURIComponent(id)}`)];
  return new Response(request.method === 'HEAD' ? null : sitemap(paths), {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' },
  });
}

function notFound(request, response) {
  return pageResponse(request, response, { meta: { title: NOT_FOUND_TITLE, hidden: true } }, 404);
}

// Puts `meta` in the page's <head>, and `text` (HTML, or a promise of it) where Vue draws the page.
// Vue replaces the text when it starts. Until then it's hidden if JavaScript is on, so it never flashes.
async function pageResponse(request, response, { meta, text, personal }, status = 200) {
  const headers = new Headers(response.headers);
  // These describe the file, not the page made from it.
  for (const name of ['etag', 'last-modified', 'content-length', 'accept-ranges']) headers.delete(name);
  if (personal) headers.set('cache-control', 'private, no-cache');
  if (request.method === 'HEAD') return new Response(null, { status, headers });

  const html = (await response.text()).replace(
    /<title>.*?<\/title>/s,
    () => `<title>${escapeHtml(meta.title)}</title>\n    ${headTags(meta)}${text ? HIDE_TEXT : ''}`,
  );
  const [start, end] = html.split(/(?<=<div id="app">)(?=<\/div>)/);
  if (!text || end === undefined) return new Response(html, { status, headers });

  // Sent in two parts, so the browser can start on the scripts and the 3D model while the text loads.
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode(start));
      const added = await text;
      controller.enqueue(encoder.encode(`<div id="page-text">\n${added}\n</div>${end}`));
      controller.close();
    },
  });
  return new Response(body, { status, headers });
}

const HIDE_TEXT = `
    <script>document.documentElement.classList.add('js')</script>
    <style>.js #page-text { display: none }</style>`;

// These files never need it. If this function fails, the page is served as it is.
export const config = {
  path: '/*',
  excludedPath: ['/assets/*', '/models/*', '/email/*', '/country', '/.netlify/*', '/*.png', '/*.ico'],
  onError: 'bypass',
};
