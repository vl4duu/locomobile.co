import { reactive, watch } from 'vue'
import { DEFAULT_CURRENCY, DEFAULT_DECIMALS, formatPrice } from '@/domain/price'
import { fetchPriced, storefront } from '@/storefront'

const STORAGE_KEY = 'cart'
const CHECKOUT_KEY = 'checkout'
const DISCOUNT_KEY = 'discount'
const hasWindow = typeof window !== 'undefined'

// Item shape: { productId, variantId, quantity, name, image, price, currency, decimals }
// `name`/`image` and the price fields are display-only — the backend re-derives the
// canonical name + price from { productId, variantId } at checkout (Task 5).
// They're kept locally for the cart total and refreshed on hydrate.

// A price never travels without its currency. Carts saved before items had one,
// and API responses that don't send one, are in US dollars.
const priceFields = ({ price, currency, decimals }) => ({
  price: typeof price === 'number' ? price : null,
  currency: currency ?? DEFAULT_CURRENCY,
  decimals: decimals ?? DEFAULT_DECIMALS,
})

function readStored() {
  if (!hasWindow) return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Migration: drop carts saved under the old { name, price, image, cartId }
    // shape (no variantId). Acceptable to lose in-flight carts on rollout.
    if (parsed.some((it) => !it || it.variantId == null)) return []
    return parsed.map((it) => ({
      productId: it.productId,
      variantId: it.variantId,
      quantity: Math.max(1, Math.floor(Number(it.quantity)) || 1),
      name: it.name,
      image: it.image,
      ...priceFields(it),
    }))
  } catch {
    return []
  }
}

function readDiscountCode() {
  try {
    return (hasWindow && localStorage.getItem(DISCOUNT_KEY)) || ''
  } catch {
    return ''
  }
}

// An amount in any other currency is neither shown nor added up.
export const hasPrice = (item) => item.price != null && item.currency === storefront.currency

// Remembers which Stripe checkout this cart went to, so that only its own order empties it.
// The API sends just the payment page's address, which contains the session id. If it ever
// doesn't, nothing is remembered and the cart is kept.
export function rememberCheckout(url) {
  const sessionId = String(url).match(/cs_(?:test|live)_[A-Za-z0-9]+/)?.[0]
  try {
    if (sessionId) localStorage.setItem(CHECKOUT_KEY, sessionId)
    else localStorage.removeItem(CHECKOUT_KEY)
  } catch {
    // Storage unavailable: the cart is kept after the order.
  }
}

// Empties the cart once, when the order it became is confirmed. Any other confirmation
// link, such as an old one, leaves the cart alone.
export function clearCartForOrder(sessionId) {
  try {
    if (!sessionId || localStorage.getItem(CHECKOUT_KEY) !== sessionId) return
    localStorage.removeItem(CHECKOUT_KEY)
  } catch {
    return
  }
  cart.clearCart()
}

export const cart = reactive({
  items: readStored(),
  // Transient user-facing notices from revalidation (price changes, removals).
  notices: [],
  // How many revalidations are running.
  refreshing: 0,
  // Why the total changed and has to be confirmed. The basket page shows it next to the checkout button.
  confirmNotice: '',
  // The code the buyer entered, or ''. Saved with the cart. See discount.js for what it takes off.
  discountCode: readDiscountCode(),

  addItem(item) {
    const existing = this.items.find((i) => i.variantId === item.variantId)
    if (existing) {
      existing.quantity += item.quantity || 1
      return
    }
    this.items.push({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity || 1,
      name: item.name,
      image: item.image,
      ...priceFields(item),
    })
  },

  incrementQuantity(variantId) {
    const it = this.items.find((i) => i.variantId === variantId)
    if (it) it.quantity += 1
  },

  decrementQuantity(variantId) {
    const it = this.items.find((i) => i.variantId === variantId)
    if (!it) return
    if (it.quantity <= 1) {
      this.removeItem(variantId)
    } else {
      it.quantity -= 1
    }
  },

  setQuantity(variantId, quantity) {
    const it = this.items.find((i) => i.variantId === variantId)
    if (!it) return
    const q = Math.floor(Number(quantity))
    if (!Number.isFinite(q) || q <= 0) {
      this.removeItem(variantId)
      return
    }
    it.quantity = q
  },

  removeItem(variantId) {
    this.items = this.items.filter((i) => i.variantId !== variantId)
  },

  clearCart() {
    this.items = []
  },

  dismissNotice(index) {
    this.notices.splice(index, 1)
  },

  get availableItems() {
    return this.items.filter((i) => !i._unavailable)
  },

  // Available items only — unavailable items are excluded from the payable total.
  // Null until all of them have a price in the shop's currency.
  get total() {
    const items = this.availableItems
    if (!items.length || !items.every(hasPrice)) return null
    return items.reduce((sum, i) => sum + i.price * i.quantity, 0)
  },

  // The total as text. A total means every available item is in the same currency,
  // so the first one speaks for all of them.
  get formattedTotal() {
    if (this.total === null) return '—'
    const { currency, decimals } = this.availableItems[0]
    return formatPrice(this.total, currency, decimals)
  },

  get hasUnavailable() {
    return this.items.some((i) => i._unavailable)
  },
})

// --- Revalidation ---------------------------------------------------------
// For each item, confirm it's still enabled and re-sync its price against the
// backend, in the shop's currency. Stale price → update + notice; disabled → flag.
let latestRefresh = 0

export async function revalidateCart() {
  const currency = storefront.currency
  if (!hasWindow || !currency) return
  const refresh = ++latestRefresh
  cart.refreshing += 1
  await Promise.all(
    cart.items.map(async (item) => {
      try {
        const res = await fetchPriced(`/api/products/${item.productId}/variants/${item.variantId}`)
        if (!res.ok && res.status !== 404) return
        const { enabled, price, currency: priceCurrency, decimals } = await res.json()
        // A newer refresh is on its way, or the shop changed currency and the watcher
        // below starts one.
        if (refresh !== latestRefresh || currency !== storefront.currency) return
        // Checkout refuses a missing or unpriced variant too.
        if (!enabled || typeof price !== 'number') {
          item._unavailable = true
          const notice = `"${item.name}" is no longer available.`
          if (!cart.notices.includes(notice)) cart.notices.push(notice)
          return
        }
        delete item._unavailable
        const was = hasPrice(item) && formatPrice(item.price, item.currency, item.decimals)
        Object.assign(item, priceFields({ price, currency: priceCurrency, decimals }))
        const now = formatPrice(item.price, item.currency, item.decimals)
        if (was && now !== was) {
          cart.notices.push(`Price of "${item.name}" updated from ${was} to ${now}.`)
        }
      } catch {
        // Network hiccup — leave the item as-is; the basket page offers another try
        // if it has no price.
      }
    }),
  )
  cart.refreshing -= 1
}

if (hasWindow) {
  let itemsFromOtherTab = false

  // Persist on any change.
  watch(
    () => cart.items,
    (items) => {
      // Never write back what another tab wrote. Two tabs in different currencies
      // would keep overwriting each other's prices.
      if (itemsFromOtherTab) {
        itemsFromOtherTab = false
        return
      }
      try {
        const serialized = JSON.stringify(
          items.map(({ productId, variantId, quantity, name, image, price, currency, decimals }) => ({
            productId,
            variantId,
            quantity,
            name,
            image,
            price,
            currency,
            decimals,
          })),
        )
        // Skip identical writes — stops a cross-tab `storage` echo loop, where
        // rehydrating from another tab's write would re-write the same value.
        if (serialized === localStorage.getItem(STORAGE_KEY)) return
        localStorage.setItem(STORAGE_KEY, serialized)
      } catch {
        // Quota/availability errors are non-fatal.
      }
    },
    { deep: true },
  )

  watch(
    () => cart.discountCode,
    (code) => {
      try {
        if (code) localStorage.setItem(DISCOUNT_KEY, code)
        else localStorage.removeItem(DISCOUNT_KEY)
      } catch {
        // Storage unavailable: the code lasts until the page is closed.
      }
    },
  )

  // Cross-tab sync. The spec fires `storage` only in *other* tabs; compare
  // defensively anyway.
  window.addEventListener('storage', (e) => {
    if (e.key === DISCOUNT_KEY) cart.discountCode = e.newValue || ''
    if (e.key !== STORAGE_KEY) return
    // Items this tab already has keep its own price and availability.
    cart.items = readStored().map((item) => {
      const mine = cart.items.find((i) => i.variantId === item.variantId)
      return mine ? Object.assign(mine, { quantity: item.quantity }) : item
    })
    itemsFromOtherTab = true
    if (cart.total === null) revalidateCart()
  })

  // The message and the code are about this cart, so they go when it's emptied.
  watch(
    () => cart.items.length,
    (length) => {
      if (length) return
      cart.confirmNotice = ''
      cart.discountCode = ''
    },
  )

  // Runs once on load, when the currency is known, and again if it falls back to US dollars.
  watch(
    () => storefront.currency,
    (currency, previous) => {
      if (!cart.items.length) return
      if (previous) {
        cart.confirmNotice = `Prices in ${previous.toUpperCase()} aren't available right now, so we've switched to US dollars. Please check the new total before you check out.`
      }
      revalidateCart()
    },
  )

  // Going back from the payment or confirmation page can restore this page as it was,
  // with a cart that has since been ordered.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    cart.items = readStored()
    cart.discountCode = readDiscountCode()
    revalidateCart()
  })
}
