// Each page's title and description, for browser tabs, search engines and shared links.
// Used by the router and by the edge function that adds them to the HTML (netlify/edge-functions/seo.js).
// No Vue, no fetch, no DOM.

// The shop's one main address. Copies of the site (locomobile.netlify.app) point to it too.
export const SITE_URL = 'https://locomobile.co';

// The home page's main heading. The page shows pictures instead, so only screen readers and search
// engines meet it as text.
export const HOME_HEADING = 'Locomobile: music and clothing';

export const NOT_FOUND_TITLE = 'Page not found | Locomobile';

// `hidden` pages are kept out of search engines. Take it off /about and /music, and give them a
// description, once they have real content.
const PAGES = {
  '/': {
    title: 'Locomobile | Music and clothing',
    description:
      'Locomobile is music and clothing. Shop hoodies, sweatshirts, t-shirts and accessories with original Locomobile designs.',
  },
  '/cookies': {
    title: 'Cookie notice | Locomobile',
    description:
      'What Locomobile stores on your device, which companies help run the shop, and how to change your cookie choices.',
  },
  '/basket': { title: 'Basket | Locomobile', hidden: true },
  '/cart': { title: 'Basket | Locomobile', hidden: true },
  '/order-confirmation': { title: 'Order confirmation | Locomobile', hidden: true },
  '/about': { title: 'About | Locomobile', hidden: true },
  '/music': { title: 'Music | Locomobile', hidden: true },
};

// Like the router, ignores capitals and a slash at the end.
export function cleanPath(path) {
  return path.toLowerCase().replace(/(.)\/$/, '$1');
}

// Undefined for products and unknown addresses.
export function pageMeta(path) {
  const clean = cleanPath(path);
  return Object.hasOwn(PAGES, clean) ? PAGES[clean] : undefined;
}

export function productTitle(product) {
  return `${product.title} | Locomobile`;
}
