# Locomobile.co

Promotional website for hobby project

## Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```

## Hidden until launch

The live site shows only a loading screen. `netlify/edge-functions/access.js` runs in front of every path and
decides who sees the shop. PR previews and local development always show it.

Two environment variables in Netlify control it. Give both the **Functions** scope and the **Production** context.
A change to either needs a new deploy.

- `SHOP_ACCESS_KEY`: the secret for the private link. Without it, nobody gets in. Never commit it.
- `SHOP_LIVE`: only the exact value `true` opens the shop to everyone.

**Open the shop on a device:** visit `https://locomobile.co/?access=<key>`. A cookie remembers the device for 90 days.

**Change the key:** set `SHOP_ACCESS_KEY` to a new value (`openssl rand -hex 32` makes one) and trigger a deploy.
Every device then needs the new link.

**Launch:** set `SHOP_LIVE` to `true` and trigger a deploy.

**See the loading screen on a PR preview:** add `?loading-screen` to any address.

Leave Netlify's Split Testing off while the site is hidden: edge functions don't run on sites that use it.

Test the function with:

```sh
node --test netlify/access.test.js
```

## Search engines

The site is drawn by JavaScript, so `netlify/edge-functions/seo.js` adds what search engines and link previews need
to the HTML of each page as it's served: title, description, main address, sharing tags, and the text, picture and
links of the home page and the products. Products also get their price as structured data, in the currency the page
shows that visitor. A new or changed product in Printify needs no deploy.

- **Titles and descriptions** of pages other than products are in `src/domain/pageMeta.js`. `/about` and `/music` are
  kept out of search engines there until they have real content.
- **If the shop API is slow or down**, the page opens without the product extras. It never fails because of them.
- **`/sitemap.xml`** lists the home page and every product. `public/robots.txt` points to it. Without a product list it
  answers 503, so search engines try again later.
- **Unknown addresses and products** still show a page, with status 404.
- It can't run while the site is hidden, because `access.js` answers first. PR previews show it, and Netlify keeps
  those out of search engines. Local development doesn't run edge functions.

Test it with:

```sh
node --test netlify/seo.test.js
```
