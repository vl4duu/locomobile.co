// Turns page details and products into the HTML that search engines and link previews read.
// Everything that comes from a product is text from Printify: it must go through escapeHtml or jsonLd.
import { DEFAULT_CURRENCY, DEFAULT_DECIMALS } from '../src/domain/price.js';
import { SITE_URL } from '../src/domain/pageMeta.js';

const MAX_DESCRIPTION = 155;

export function escapeHtml(text) {
  const codes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(text ?? '').replace(/[&<>"']/g, (char) => codes[char]);
}

// A `<` in a product's text could end the script early, so none is left in.
function jsonLd(data) {
  const json = JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', trade: '™', reg: '®', copy: '©', deg: '°',
};

function decodeEntity(match, code) {
  if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? match;
  const number = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
  return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
}

// The paragraphs of an HTML description as plain text. Not safe as HTML until it's escaped again.
export function paragraphs(html) {
  return String(html ?? '')
    .replace(/<(br|\/p|\/li|\/div|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .split('\n')
    .map((line) => line.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, decodeEntity).replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function shorten(text) {
  if (text.length <= MAX_DESCRIPTION) return text;
  const cut = text.slice(0, MAX_DESCRIPTION);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : undefined).replace(/[\s,;:.–—-]+$/, '')}…`;
}

// The tags for <head>. Without a `path` the page has no address of its own (a 404).
export function headTags({ title, description, path, image, hidden, type = 'website', data }) {
  const meta = (attribute, name, content) =>
    content ? `<meta ${attribute}="${name}" content="${escapeHtml(content)}">` : '';
  const address = path && SITE_URL + path;
  return [
    hidden && meta('name', 'robots', 'noindex'),
    meta('name', 'description', description),
    address && `<link rel="canonical" href="${escapeHtml(address)}">`,
    ...(hidden
      ? []
      : [
          meta('property', 'og:site_name', 'Locomobile'),
          meta('property', 'og:type', type),
          meta('property', 'og:title', title),
          meta('property', 'og:description', description),
          meta('property', 'og:url', address),
          meta('property', 'og:image', image),
          meta('name', 'twitter:card', image ? 'summary_large_image' : 'summary'),
        ]),
    data && jsonLd(data),
  ]
    .filter(Boolean)
    .join('\n    ');
}

export const SITE_DATA = { '@type': 'WebSite', name: 'Locomobile', url: `${SITE_URL}/` };

// `variants` are the ones the visitor can buy from what the page shows: see offeredVariants().
export function productData({ product, variants, images, description, path }) {
  // For an out-of-stock product Google still needs a price.
  const priced = variants.length ? variants : product.variants;
  const amount = (cents) => {
    const decimals = product.decimals ?? DEFAULT_DECIMALS;
    return (cents / 10 ** decimals).toFixed(decimals);
  };
  const prices = priced.map((v) => v.price).filter((price) => price > 0);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const shared = {
    url: SITE_URL + path,
    priceCurrency: (product.currency ?? DEFAULT_CURRENCY).toUpperCase(),
    availability: `https://schema.org/${variants.length ? 'InStock' : 'OutOfStock'}`,
  };
  return {
    '@type': 'Product',
    name: product.title,
    description,
    image: images,
    url: SITE_URL + path,
    brand: { '@type': 'Brand', name: 'Locomobile' },
    offers: !prices.length
      ? undefined
      : low === high
        ? { '@type': 'Offer', price: amount(low), ...shared }
        : {
            '@type': 'AggregateOffer',
            lowPrice: amount(low),
            highPrice: amount(high),
            offerCount: prices.length,
            ...shared,
          },
  };
}

// Browsers download a lazy picture only when it's shown, and with JavaScript on, it never is.
const picture = (src, alt) =>
  src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="300" height="300" loading="lazy">` : '';

export function homeText({ heading, description, products }) {
  const items = products.map(
    ({ id, title, image }) =>
      `<li><a href="/products/${escapeHtml(encodeURIComponent(id))}">${picture(image, title)} ${escapeHtml(title)}</a></li>`,
  );
  return `<h1>${escapeHtml(heading)}</h1>
<p>${escapeHtml(description)}</p>
<ul>
${items.join('\n')}
</ul>
<p><a href="/cookies">Cookie notice</a></p>`;
}

export function productText({ product, image, lines }) {
  return `<p><a href="/">Locomobile</a></p>
<h1>${escapeHtml(product.title)}</h1>
${picture(image, product.title)}
${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('\n')}`;
}

export function sitemap(paths) {
  const urls = paths.map((path) => `  <url><loc>${escapeHtml(SITE_URL + path)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}
