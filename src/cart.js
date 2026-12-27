import { reactive, watch } from 'vue'
import { API_BASE_URL } from '@/config'
import { DEFAULT_CURRENCY, DEFAULT_DECIMALS, formatPrice } from '@/domain/price'

const STORAGE_KEY = 'cart'
const CHECKOUT_KEY = 'checkout'
const hasWindow = typeof window !== 'undefined'

// Item shape: { productId, variantId, quantity, name, image, price, currency, decimals }
// `name`/`image` and the price fields are display-only — the backend re-derives the
// canonical name + price from { productId, variantId } at checkout (Task 5).
// They're kept locally for the cart total and refreshed on hydrate.

// A price never travels without its currency. Carts saved before items had one,
// and API responses that don't send one, are in US dollars.
const priceFields = ({ price, currency, decimals }) => ({
  price: Number(price) || 0,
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

  // Available items only — unavailable items are excluded from the payable total.
  get total() {
    return this.items.reduce(
      (sum, i) => (i._unavailable ? sum : sum + (i.price || 0) * i.quantity),
      0,
    )
  },

  // The total as text. Every item is in the same currency, because the shop only
  // ever asks for one, so the first item speaks for all of them.
  get formattedTotal() {
    const { currency, decimals } = this.items[0] ?? {}
    return formatPrice(this.total, currency, decimals)
  },

  get hasUnavailable() {
    return this.items.some((i) => i._unavailable)
  },
})

// --- Revalidation on hydrate ----------------------------------------------
// For each persisted item, confirm it's still enabled and re-sync its price
// against the backend. Stale price → update + notice; disabled → flag.
export async function revalidateCart() {
  if (!hasWindow) return
  await Promise.all(
    cart.items.map(async (item) => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/products/${item.productId}/variants/${item.variantId}`,
        )
        if (!res.ok) return
        const { enabled, price, currency, decimals } = await res.json()
        if (!enabled) {
          item._unavailable = true
          const notice = `"${item.name}" is no longer available.`
          if (!cart.notices.includes(notice)) cart.notices.push(notice)
          return
        }
        delete item._unavailable
        if (typeof price !== 'number') return
        const was = formatPrice(item.price, item.currency, item.decimals)
        Object.assign(item, priceFields({ price, currency, decimals }))
        const now = formatPrice(item.price, item.currency, item.decimals)
        if (now !== was) {
          cart.notices.push(`Price of "${item.name}" updated from ${was} to ${now}.`)
        }
      } catch {
        // Network hiccup — leave the item as-is; re-checked at next hydrate.
      }
    }),
  )
}

if (hasWindow) {
  // Persist on any change.
  watch(
    () => cart.items,
    (items) => {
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

  // Cross-tab sync. The spec fires `storage` only in *other* tabs; compare
  // defensively anyway.
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return
    cart.items = readStored()
  })

  // Going back from the payment or confirmation page can restore this page as it was,
  // with a cart that has since been ordered.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    cart.items = readStored()
    revalidateCart()
  })

  // Kick off revalidation once on load if there's anything to check.
  if (cart.items.length) revalidateCart()
}
