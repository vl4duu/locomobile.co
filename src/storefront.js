import { reactive } from 'vue'
import { API_BASE_URL } from '@/config'
import { DEFAULT_CURRENCY } from '@/domain/price'

// No prices show until the lookup ends, so this is also the longest a visitor waits for them.
const LOOKUP_TIMEOUT_MS = 5000

export const storefront = reactive({
  // The one currency the shop shows and charges. Null until we know it: until then, ask for no
  // prices and show none. Watch it, because it can still fall back to US dollars later.
  currency: null,
  // The visitor's two-letter country code, or null while we don't know it.
  country: null,
  // True only when we know the visitor is in a country we don't ship to.
  noShipping: false,
})

async function lookUp() {
  const signal = AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  // A Netlify edge function (netlify/edge-functions/country.js). Local development doesn't have it and
  // gets the site's HTML instead, so only two letters count as an answer.
  const country = (await (await fetch('/country', { signal })).text()).trim()
  if (!/^[a-z]{2}$/i.test(country)) return DEFAULT_CURRENCY
  storefront.country = country.toUpperCase()

  const response = await fetch(`${API_BASE_URL}/api/storefront?country=${country}`, { signal })
  if (!response.ok) return DEFAULT_CURRENCY
  const { currency, shipsHere } = await response.json()
  storefront.noShipping = shipsHere === false
  return currency || DEFAULT_CURRENCY
}

lookUp()
  .catch(() => DEFAULT_CURRENCY)
  .then((currency) => {
    storefront.currency = currency
  })

export function fallBackToDollars() {
  storefront.currency = DEFAULT_CURRENCY
}

// GET an API route that returns prices, in the shop's currency. If that currency is no longer on
// offer, the shop switches to US dollars, so check that `storefront.currency` is still the one you
// asked with before using the answer.
export async function fetchPriced(path) {
  const response = await fetch(
    `${API_BASE_URL}${path}?currency=${encodeURIComponent(storefront.currency)}`,
  )
  if (response.status === 400) {
    const { code } = await response.clone().json().catch(() => ({}))
    if (code === 'currency_unavailable') fallBackToDollars()
  }
  return response
}
