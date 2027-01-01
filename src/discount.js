import { computed, reactive, ref, watch } from 'vue'
import { API_BASE_URL } from '@/config'
import { cart, revalidateCart } from '@/cart'
import { fallBackToDollars, storefront } from '@/storefront'

const CHECK_TIMEOUT_MS = 20000

const REFUSALS = {
  invalid_code: "This code isn't valid for this order, so this is the full price.",
  total_too_low: "This code can't be used: the rest would be too little to pay by card.",
}
const UNCHECKED = "We couldn't check your code, so this is the full price."
const AT_CHECKOUT = " You haven't been charged."

export const discountItems = () =>
  cart.availableItems.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity }))

// The basket's one discount code. The code is saved with the cart (cart.discountCode), but what it
// takes off is always the API's answer for the basket as it is now, and never saved.
export function useDiscount() {
  // { code, subtotal, discount, total, currency, decimals } from the API, or null.
  const applied = ref(null)
  const checking = ref(false)
  const message = ref('')
  // The code is kept, but we don't know what it takes off.
  const unchecked = ref(false)
  let latest = 0

  // Everything the discount depends on. Null until the basket has a total.
  const order = computed(() =>
    cart.total === null ? null : JSON.stringify([discountItems(), storefront.currency, cart.total]),
  )

  async function check() {
    const request = ++latest
    const code = cart.discountCode
    const asked = order.value
    applied.value = null
    unchecked.value = false
    checking.value = false
    if (!code) return // keeps the message that says why
    message.value = ''
    if (asked === null) return

    checking.value = true
    const outdated = () => request !== latest || asked !== order.value || code !== cart.discountCode
    try {
      const response = await fetch(`${API_BASE_URL}/api/discount`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, items: discountItems(), currency: storefront.currency }),
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      })
      const data = await response.json()
      if (outdated()) return
      if (response.ok && data.subtotal === cart.total) {
        applied.value = data
        return
      }
      if (refuse(data.code)) return
      if (data.code === 'currency_unavailable') {
        fallBackToDollars() // a new order, so it's checked again
        return
      }
      // Prices or stock changed. The refresh changes the order, and then it's checked again.
      if (response.ok || data.unavailable) await revalidateCart()
      if (!outdated()) fail()
    } catch {
      if (!outdated()) fail()
    } finally {
      if (request === latest) checking.value = false
    }
  }

  function fail(atCheckout = false) {
    applied.value = null
    unchecked.value = true
    message.value = UNCHECKED + (atCheckout ? AT_CHECKOUT : '')
  }

  // True if the API said this code can't be used. Then it's dropped, and the full price is back.
  function refuse(reason, atCheckout = false) {
    if (!Object.hasOwn(REFUSALS, reason)) return false
    cart.discountCode = ''
    message.value = REFUSALS[reason] + (atCheckout ? AT_CHECKOUT : '')
    return true
  }

  function apply(input) {
    const code = input.replace(/\s+/g, '').toUpperCase()
    message.value = code ? '' : 'Enter a code first.'
    cart.discountCode = code
  }

  function remove() {
    message.value = ''
    cart.discountCode = ''
  }

  watch([order, () => cart.discountCode], check, { immediate: true })

  return reactive({ applied, checking, message, unchecked, apply, remove, refuse, fail, retry: check })
}
