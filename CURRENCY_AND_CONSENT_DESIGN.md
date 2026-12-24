# Local currency and cookie consent: design

Status: **proposed, 2026-12-24**. Nothing here is built. It covers the frontend (`locomobile.co`) and the API
(`locomobile.co-api`). Trello: "Figure out currency conversion" (#15) and "Analytics" (#13).

## The problem

The price tag is only the visible part.

1. **The shop shows dollars and checkout charges pounds.** The `$` is hardcoded in `ProductCatalog.vue`,
   `ProductDetailsView.vue`, `PayList.vue` (twice) and the price-change notice in `cart.js`. Checkout sends the same
   number to Stripe as `gbp` (API `2a8b133`, 2026-10-13). The cart icon in the nav bar is a dollar sign too. A sweatshirt shown at $140.00 is charged at £140.00.
2. **No price says what currency it's in.** Printify sends a bare number, the API passes it on, and each side guesses.
   That's how problem 1 happened, and converting on top of a guess would make it worse.
3. **The accounts mix currencies.** `PROFIT_TRACKING_DESIGN.md` says to store everything in USD, but sales are now
   in GBP. Its formula, `amount_total - stripe_fee - printify_cost - printify_shipping_cost`, would subtract dollar
   costs from pound sales.
4. **There's no consent system**, and analytics (Task 8) can't start without one.

5. **Production costs are public.** `GET /api/products/:id` returns Printify's raw product, including `cost` for every
   variant (seen on the live API, 2026-12-24). Anyone can work out the margin. Nothing in the shop reads it.

## Rules

1. **The price shown is the price charged**, to the penny. No "approximately".
2. **The API does the converting.** The browser only formats. Checkout never trusts a price or a rate from the browser.
3. **Every amount travels with its currency.**
4. **Nothing optional is stored or loaded before the visitor agrees**, and the shop works fully if they refuse.

## Part 1: currency

### Which currencies

**GBP and RON at launch.** Checkout only ships to the UK and Romania (`allowed_countries: ['GB', 'RO']`), so nobody
else can buy yet. Everyone else sees GBP. When a new country is added to shipping, add its currency in the same change.

### How a price is worked out

- The Printify price is the **base price, in GBP**. This is what `2a8b133` says ("the shop sells in pounds"). Vlad
  needs to confirm it (decision 1).
- Local price = base price × rate, then rounded by one rule per currency. It's worked out per item, so a line is
  always unit price × quantity.
- **Rates are a small fixed table in the API**, with the date they were set. They include a margin for Stripe's
  conversion fee and for rates moving. Changing one is a one-line PR, and they're reviewed monthly.

### Options considered

| Option | For | Against | |
|---|---|---|---|
| **Fixed rates in the API** | Shown always equals charged; steady, tidy prices; no new service or table | We carry small rate movements between reviews | **Chosen** |
| Stripe Adaptive Pricing | A Dashboard switch; Stripe carries the rate risk | Works only on Stripe's page, and Stripe picks the currency, so the shop could show one price and checkout another. The buyer pays a 2–4% fee | Rejected: breaks rule 1 |
| Live rates (Stripe FX Quotes, or a daily feed) | Always current | FX Quotes is a preview API. Prices change daily, and it needs storage plus a fallback for outages | Later, if volume justifies it |
| Converting in the browser | Quick to build | Checkout would still charge pounds: today's bug again | Rejected |

### How we pick the visitor's currency

In order:

1. The currency they picked before, from the `currency` cookie.
2. The country they're visiting from: RO → RON, anything else → GBP. A small Netlify edge function at `/country`
   returns the two-letter country code. It stores nothing and logs nothing, so it needs no cookie.
3. GBP, if that fails. Local development always gets this.

A picker in the nav bar changes it at any time. **The cookie is written only when someone uses the picker**, never from
the country guess. It holds just the currency code (`Secure`, `SameSite=Lax`, 6 months).

### API changes

All are additive. A request without `currency` behaves as it does today, so the live site keeps working while the API
ships first. No CORS or environment variable changes.

| Route | Change |
|---|---|
| `GET /api/products`, `GET /api/products/:id`, `GET /api/products/:id/variants/:variantId` | Optional `?currency=ron`. Prices come back in that currency's smallest unit, and each product or variant carries `currency`. An unsupported currency → `400` |
| `POST /api/create-checkout-session` | Optional `currency` and `expectedTotal`. The API prices the order itself. If its total differs from `expectedTotal`, it returns `409 {"error": …, "code": "price_changed"}` and creates no session. An unsupported currency → `400` |

**This changes a guardrail, so it needs Vlad's approval.** `AGENTIC_WORKFLOW.md` §6 says "Currency is `gbp`" and "The
price comes only from Printify `variant.price`". Proposed wording, to merge before step 2: *"The price is worked out
only on the server: Printify `variant.price` × the API's rate table. Currency comes from a fixed list and defaults to
`gbp`."* The other rules for that route stay as they are.

To watch for when building:

- `fetch_product()` returns a cached object. Convert a **copy**, or the next visitor gets a converted price converted again.
- Turn Adaptive Pricing off on each session (`adaptive_pricing[enabled]=false`), so Stripe can't convert a second time.
  Check in test mode that it works with the pinned `stripe==7.11.0`.
- `GET /api/products/:id` must return only the fields the shop uses, without `cost`. Otherwise an unconverted cost would
  sit next to a converted price.
- The checkout route has **no tests today**. They come first.

### Frontend changes

- One `formatPrice(amount, currency)` built on `Intl.NumberFormat`, used everywhere. No currency symbols in templates.
- Changing currency refetches prices. Cart items store their `currency`; an item in another currency (or from before
  this change) shows no price until it's refreshed.
- **Checkout stays disabled until every item has a price in the selected currency.** Today a failed refresh is ignored,
  and an item without a price counts as 0 in the total.
- The shop always sends `currency` and `expectedTotal`.
- On `409`, refresh the cart, say that prices changed, and let the buyer confirm.
- The order confirmation page already uses the currency from the order. It moves to `formatPrice`.

### Accounts

`Purchase.currency` and `amount_total` already record what the buyer paid. For the books we also need what arrived in GBP:

- Build the planned Stripe fee capture (step 3 of `PROFIT_TRACKING_DESIGN.md`), taking `amount`, `fee`, `net`,
  `currency` and `exchange_rate` from Stripe's balance transaction. That's Stripe's own figure, not our estimate.
- Store Printify costs with their currency. Its API examples show USD; check a real order.
- Rewrite the "store raw USD" decision and the profit formula, so everything is in GBP before anything is subtracted.
- This needs a migration. It can follow the launch, because past orders can be filled in from Stripe.

## Part 2: cookie consent

### What the site stores and loads today

| What | Where it goes | Consent |
|---|---|---|
| Cart (`localStorage`) | Stays in the browser | Not needed for the basket itself, see below |
| Product images | `images-api.printify.com` | Needed to show the products. List it |
| Product data and checkout | Our API, hosted by Render (`onrender.com`) | Needed for the shop to work. List it |
| Dribbble logo on the loading screen | The visitor's browser contacts `cdn.dribbble.com` | **Remove it.** It's decoration, and it doesn't load anyway |
| Stripe | Only after leaving for Stripe's own checkout page | Covered by Stripe's page. `@stripe/stripe-js` is installed but never used, so remove it |
| Analytics | Not installed | **Needed** |
| Error reports from the browser (Sentry, Task 8) | Not installed | Treat as **needed** |

The same rules cover cookies and `localStorage`, so using one instead of the other changes nothing.

**So nothing optional runs on the site today.** The widget becomes legally necessary when analytics arrives, and has to
ship before it or together with it.

### The currency cookie

EU guidance treats a preference the visitor chose by clicking as exempt from consent, but only for about a browser
session. Keeping it longer is fine if a clear notice sits next to the control. So the picker says: *"We'll remember
this with a cookie for 6 months."* It doesn't wait for the consent widget. The same reasoning applies to keeping the
cart for longer than a visit: say so on the cookie page.

### The widget

- A bar at the bottom of the page. **Accept** and **Reject** have the same size and weight. It doesn't block the shop.
- Two categories: **Necessary** (always on, explained) and **Analytics and error reports** (off until accepted).
- A **"Cookie settings"** link in the footer reopens it, so changing your mind is as easy as choosing.
- The choice is stored with a version number and a date. Ask again after 6 months, or when the categories change.
- It's our own small Vue component (`src/consent.js` + `ConsentBanner.vue`). Two categories don't justify a paid service.
- Everything optional goes through `consent.js`. Rejecting later stops analytics and deletes its cookies.
- It works with a keyboard and a screen reader.

**This changes Task 8.** That plan loads Google's script straight away with consent set to "denied", which still
contacts Google before the visitor has chosen. Instead, **don't load the script at all until Accept**. Browser-side
Sentry follows the same rule. The cost is that we won't see errors from visitors who refuse. Sentry on the API isn't
affected.

The widget links to a cookie policy, which doesn't exist yet (Task 9). A short, accurate `/cookies` page listing the
table above has to ship with it, along with a footer, which the site doesn't have. When Task 9 is done, Termly's text
replaces ours on that page. The table stays, and Task 9 adds its links to the same footer.

## Order of work

Each step is its own PR and can go live alone.

| # | What | Repo | Risk | Needs |
|---|---|---|---|---|
| 0 | **Stop the mismatch:** show `£` instead of `$`, and replace the dollar-sign cart icon | frontend | yellow | Vlad checks that Adaptive Pricing is off in the Stripe Dashboard, or Stripe could still offer lei. The change is right whatever decision 1 turns out to be |
| 1 | Tests for the checkout route, and stop returning `cost` | API | yellow | – |
| 2 | Currency in the API: rate table, `?currency=`, checkout | API | **red** (money) | Decisions 1–3, and the §6 change |
| 3 | Country lookup, picker, cookie, `formatPrice` | frontend | yellow | Step 2 live |
| 4 | Consent widget, footer, `/cookies` page, remove Dribbble and `stripe-js` | frontend | yellow | – |
| 5 | Accounts in GBP | API | **red** (schema) | Best soon after step 3 |
| 6 | Analytics and browser error reports | frontend | yellow | Step 4 and decision 4 |

Steps 1–3 and step 4 don't depend on each other.

## How we'll know it works

- **API tests:** GBP is unchanged; RON conversion and rounding; the cache isn't modified; unsupported currency → 400;
  stale total → 409 with no Stripe session; no `currency` → GBP.
- **Browser, in Stripe test mode:** for both currencies, the same total in the catalog, cart, Stripe page, confirmation
  page and `Purchase` row.
- **Consent:** on a fresh visit and after Reject, there are no optional cookies, and no requests to
  any host that isn't listed as needed in the table above.
- **Only Vlad can check:** a real visit from Romania, and how a RON payment arrives in Stripe.

## Decisions for Vlad

1. **Are the prices set in Printify meant as pounds?** Recommended: yes, as `2a8b133` says. If they were set as dollars,
   every order is overcharged and the prices need correcting in Printify first.
2. **How should lei prices round?** Recommended: up to the next whole leu.
3. **How much margin on the rate?** It should at least cover Stripe's conversion fee. Check the fee on the account first.
4. **Which analytics?** Recommended: decide before step 6, not now. The widget is the same either way.

Also check in Stripe whether any of the 8 orders in the database came from real customers since 2026-10-13. They saw
dollars and may have paid pounds, so they could be owed a refund.

## Not verified

- The current UK regulator (ICO) guidance: its site refused automated access. The UK changed these rules in 2025 and
  added an exception for preferences. This plan follows the stricter EU reading. **Have the final wording checked
  before launch; this isn't legal advice.**
- Which currency Printify's prices are in. Its API docs don't say.
- Stripe's current conversion fee, and whether the live account can take RON.

## Sources

- [Stripe: Adaptive Pricing](https://docs.stripe.com/payments/currencies/localize-prices/adaptive-pricing)
- [Stripe: FX Quotes API](https://docs.stripe.com/payments/currencies/localize-prices/fx-quotes-api)
- [EU Article 29 Working Party, Opinion 04/2012 on the cookie consent exemption](https://ec.europa.eu/justice/article-29/documentation/opinion-recommendation/files/2012/wp194_en.pdf), sections 3.1, 3.6 and 4.3
- [Clifford Chance on the UK's new exceptions](https://www.cliffordchance.com/insights/resources/blogs/talking-tech/en/articles/2025/09/uk-ico-s-updated-guidance-for-new-exceptions-to-cookie-consents-.html) (about the 2025 draft)
- [Netlify edge functions: location data](https://docs.netlify.com/build/edge-functions/api/)
- [Printify API reference](https://developers.printify.com/)
