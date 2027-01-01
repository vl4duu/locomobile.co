<template>
  <div class="basket-view">
    <div class="container">
      <header>
        <button @click="router.push('/')" class="back-btn">BACK</button>
        <h1>BASKET</h1>
      </header>

      <CancelledCheckoutNotice class="cancelled-region"/>

      <div v-if="cart.items.length === 0" class="empty-cart">
        <p>EMPTY</p>
        <button @click="router.push('/')" class="shop-btn">BROWSE CATALOG</button>
      </div>

      <div v-else class="cart-content">
        <ShippingNotice v-if="storefront.noShipping">The products in your basket do not ship to your country.</ShippingNotice>

        <div v-if="cart.notices.length" class="notices">
          <div v-for="(note, i) in cart.notices" :key="i" class="notice">
            <span>{{ note }}</span>
            <button @click="cart.dismissNotice(i)" class="notice-dismiss" aria-label="Dismiss">×</button>
          </div>
        </div>

        <div class="items-list">
          <div
            v-for="item in cart.items"
            :key="item.variantId"
            class="cart-item"
            :class="{ unavailable: item._unavailable }"
          >
            <!-- The name is beside it, so the picture needs no alt text. The box stays if it can't load. -->
            <div class="item-image">
              <img v-if="item.image" :src="item.image" alt="" @error="$event.target.hidden = true"/>
            </div>

            <div class="item-info">
              <span class="item-name">{{ item.name }}</span>
              <span v-if="item._unavailable" class="item-status">NO LONGER AVAILABLE</span>
              <span v-else-if="!hasPrice(item)" class="item-price">
                {{ refreshing ? 'LOADING PRICE...' : 'PRICE UNAVAILABLE' }}
              </span>
              <span v-else class="item-price">{{ formatPrice(item.price, item.currency, item.decimals) }} each</span>
            </div>

            <div v-if="!item._unavailable" class="qty-controls">
              <button @click="!loading && cart.decrementQuantity(item.variantId)" :aria-disabled="loading" class="qty-btn" aria-label="Decrease">−</button>
              <span class="qty-value">{{ item.quantity }}</span>
              <button @click="!loading && cart.incrementQuantity(item.variantId)" :aria-disabled="loading" class="qty-btn" aria-label="Increase">+</button>
            </div>

            <button @click="!loading && cart.removeItem(item.variantId)" :aria-disabled="loading" class="remove-btn">REMOVE</button>
          </div>
        </div>

        <div class="cart-footer">
          <form class="discount" @submit.prevent="submitCode">
            <label for="discount-code">DISCOUNT CODE</label>
            <div class="discount-entry">
              <input
                id="discount-code"
                v-model="codeInput"
                :readonly="loading || !!cart.discountCode"
                maxlength="100"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                aria-describedby="discount-message"
              />
              <!-- One button, so the keyboard focus stays on it when its job changes. -->
              <button
                type="button"
                class="discount-btn"
                :aria-disabled="loading || discount.checking"
                @click="cart.discountCode ? removeCode() : submitCode()"
              >
                {{ discount.checking ? 'CHECKING...' : cart.discountCode ? 'REMOVE' : 'APPLY' }}
              </button>
            </div>
            <!-- Always in the page, so screen readers announce what changes in it. -->
            <p id="discount-message" role="status" class="discount-message">
              {{ discount.message }}
              <span v-if="discount.applied" class="visually-hidden">
                Code {{ discount.applied.code }} applied. {{ money(discount.applied.discount) }} off.
                New total {{ money(discount.applied.total) }}.
              </span>
            </p>
            <button v-if="discount.unchecked" type="button" :aria-disabled="loading" class="retry-btn" @click="retryCode">TRY AGAIN</button>
          </form>

          <template v-if="discount.applied">
            <div class="total-part">
              <span>SUBTOTAL</span>
              <span>{{ money(discount.applied.subtotal) }}</span>
            </div>
            <div class="total-part">
              <span>DISCOUNT ({{ discount.applied.code }})</span>
              <span>−{{ money(discount.applied.discount) }}</span>
            </div>
          </template>
          <div class="total">
            <span>TOTAL</span>
            <span>{{ discount.applied ? money(discount.applied.total) : cart.formattedTotal }}</span>
          </div>
          <p v-if="cart.confirmNotice" class="notice confirm-notice" role="alert">{{ cart.confirmNotice }}</p>
          <p v-if="cart.hasUnavailable" class="checkout-warning">
            Remove unavailable items to check out.
          </p>
          <p v-if="missingPrices && !refreshing" class="checkout-warning">
            We couldn't load every price.
            <button @click="revalidateCart" class="retry-btn">TRY AGAIN</button>
          </p>
          <p v-if="deliveryNotice" class="notice confirm-notice" role="alert">{{ deliveryNotice }}</p>
          <button @click="handleCheckout" :aria-disabled="checkoutDisabled" class="checkout-btn">
            {{ loading ? 'PROCESSING...' : 'CHECKOUT' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onBeforeUnmount, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { cart, hasPrice, rememberCheckout, revalidateCart } from '@/cart';
import { useDiscount } from '@/discount';
import { formatPrice } from '@/domain/price';

const router = useRouter();
import { API_BASE_URL } from '@/config';
import { fallBackToDollars, storefront } from '@/storefront';
import CancelledCheckoutNotice from '@/components/CancelledCheckoutNotice.vue';
import ShippingNotice from '@/components/ShippingNotice.vue';

// Long enough for a server that has to wake up first.
const CHECKOUT_TIMEOUT_MS = 60000;
const LEAVING_TIMEOUT_MS = 15000;

// From the click on CHECKOUT until it fails or the payment page opens. The basket and the code can't be
// changed meanwhile. The controls get aria-disabled, because a disabled one loses the keyboard focus.
const loading = ref(false);
let leavingTimer;

function unlock() {
  clearTimeout(leavingTimer);
  loading.value = false;
}

// Going back from the payment page can restore this page as it was, still locked.
const onPageShow = (event) => { if (event.persisted) unlock(); };
onMounted(() => window.addEventListener('pageshow', onPageShow));
onBeforeUnmount(() => window.removeEventListener('pageshow', onPageShow));

// Why checkout refused to deliver this cart, naming the items. Out of date once one is removed.
const deliveryNotice = ref('');
watch(() => cart.items.length, () => { deliveryNotice.value = ''; });

const refreshing = computed(() => !storefront.currency || cart.refreshing > 0);
const missingPrices = computed(() => cart.availableItems.some((item) => !hasPrice(item)));

const checkoutDisabled = computed(
  () => loading.value || discount.checking || cart.total === null || cart.hasUnavailable,
);

const discount = useDiscount();
const codeInput = ref(cart.discountCode);
// Cleared when the code is removed or the basket emptied, but not when it's refused: a typo can be corrected.
watch(() => cart.discountCode, (code) => { if (code || !discount.message) codeInput.value = code; });
const money = (amount) => formatPrice(amount, discount.applied.currency, discount.applied.decimals);

function submitCode() {
  if (!loading.value && !cart.discountCode) discount.apply(codeInput.value);
}

async function removeCode() {
  if (loading.value || discount.checking) return;
  discount.remove();
  await nextTick();
  document.getElementById('discount-code')?.focus();
}

function retryCode() {
  if (loading.value) return;
  // The button is about to go.
  document.getElementById('discount-code')?.focus();
  discount.retry();
}

// Re-check availability/prices whenever the basket is opened.
onMounted(revalidateCart);

const checkoutItems = () => cart.items.map(item => ({
  productId: item.productId,
  variantId: item.variantId,
  quantity: item.quantity
}));
const basketNow = () => JSON.stringify([checkoutItems(), cart.discountCode, storefront.currency]);

const handleCheckout = async () => {
  if (checkoutDisabled.value) return;

  loading.value = true;
  const sent = basketNow();
  let leaving = false;
  cart.confirmNotice = '';
  deliveryNotice.value = '';
  try {
    const response = await fetch(`${API_BASE_URL}/api/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: checkoutItems(),
        currency: storefront.currency,
        expectedTotal: cart.total,
        ...(discount.applied && {
          discountCode: discount.applied.code,
          expectedDiscountedTotal: discount.applied.total,
        }),
      }),
      signal: AbortSignal.timeout(CHECKOUT_TIMEOUT_MS),
    });

    const data = await response.json();
    // Another tab can still change the basket or the code. This answer isn't about what's shown now.
    if (sent !== basketNow()) {
      // A newer message, such as a change of currency, says more.
      if (cart.items.length && !cart.confirmNotice) cart.confirmNotice = 'Your basket has changed. Please check the total, then check out again.'
      return;
    }
    if (discount.refuse(data.code, true)) return;
    if (data.url) {
      rememberCheckout(data.url);
      window.location.href = data.url;
      // Stays locked while the payment page opens, but not for good if the buyer stops that.
      leaving = true;
      leavingTimer = setTimeout(unlock, LEAVING_TIMEOUT_MS);
    } else if (response.status === 400 && data.unavailable) {
      for (const variantId of data.unavailable) {
        const item = cart.items.find((i) => i.variantId === variantId)
        if (item) item._unavailable = true
      }
      cart.notices.push('Some items are no longer available.')
      await revalidateCart()
    } else if (response.status === 400 && data.code === 'not_deliverable') {
      deliveryNotice.value = data.error;
    } else if (response.status === 409 && data.code === 'price_changed') {
      // Before the refresh, which can replace it: the currency may go off offer meanwhile.
      cart.confirmNotice = 'Prices have changed. Please check the new total, then check out again.'
      await revalidateCart()
    } else if (response.status === 409 && data.code === 'discount_changed') {
      // Unless the prices changed meanwhile: then it's being checked again.
      if (data.discount.subtotal === cart.total) discount.applied = data.discount;
      cart.confirmNotice = 'Your discount has changed. Please check the new total, then check out again.'
    } else if (data.code === 'code_check_failed') {
      discount.fail(true)
    } else if (response.status === 400 && data.code === 'currency_unavailable') {
      // cart.js sees the change, says so and refreshes the prices.
      fallBackToDollars()
    } else {
      console.error('Checkout failed', data);
      alert('Checkout failed. Please try again.');
    }
  } catch (error) {
    console.error('Checkout error:', error);
    alert('Error connecting to the payment server.');
  } finally {
    if (!leaving) unlock();
  }
};
</script>

<style scoped>
.basket-view {
  min-height: 100vh;
  padding-top: 200px;
  color: white;
  font-family: 'Courier New', Courier, monospace;
  background: url("data:image/svg+xml,%3Csvg viewBox='0 0 250 250' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3CfeComponentTransfer%3E%3CfeFuncA type='linear' slope='0.22'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E"),
    rgba(18, 18, 18, 1);
  background-blend-mode: soft-light;
  backdrop-filter: blur(20px);
}

.container {
  max-width: 600px;
  margin: 0 auto;
  padding: 40px 20px;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
  padding-bottom: 20px;
  margin-bottom: 40px;
}

h1 {
  font-size: 1.5rem;
  margin: 0;
  letter-spacing: 4px;
  font-weight: normal;
}

.back-btn {
  background: none;
  border: 1px solid white;
  color: white;
  padding: 5px 15px;
  cursor: pointer;
  font-family: inherit;
  font-size: 0.8rem;
  transition: all 0.3s ease;
}

.back-btn:hover {
  background: white;
  color: black;
}

.cancelled-region:not(:empty) {
  margin-bottom: 30px;
}

.empty-cart {
  text-align: center;
  padding: 60px 0;
  letter-spacing: 2px;
}

.shop-btn {
  background: white;
  color: black;
  border: none;
  padding: 10px 20px;
  margin-top: 30px;
  cursor: pointer;
  font-family: inherit;
  font-weight: bold;
  letter-spacing: 1px;
}

.notices {
  margin-bottom: 30px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.notice {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.05);
  font-size: 0.8rem;
  letter-spacing: 1px;
}

.confirm-notice {
  margin: -20px 0 20px;
}

.notice-dismiss {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.6);
  cursor: pointer;
  font-size: 1.1rem;
  line-height: 1;
}

.notice-dismiss:hover {
  color: white;
}

.items-list {
  margin-bottom: 40px;
}

.cart-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 20px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.cart-item.unavailable {
  color: #ff4d4d;
  opacity: 0.8;
}

.item-image {
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  background: rgba(255, 255, 255, 0.05);
}

.item-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.unavailable .item-image {
  filter: grayscale(1);
  opacity: 0.5;
}

.item-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.item-status {
  font-size: 0.75rem;
  letter-spacing: 1px;
  color: #ff4d4d;
}

.qty-controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

.qty-btn {
  width: 28px;
  height: 28px;
  background: none;
  border: 1px solid rgba(255, 255, 255, 0.4);
  color: white;
  cursor: pointer;
  font-family: inherit;
  font-size: 1rem;
  line-height: 1;
}

.qty-btn:hover:not([aria-disabled='true']) {
  background: white;
  color: black;
}

.qty-value {
  min-width: 1.5ch;
  text-align: center;
}

.checkout-warning {
  color: #ff4d4d;
  font-size: 0.8rem;
  letter-spacing: 1px;
  margin: -20px 0 20px;
}

.retry-btn {
  background: none;
  border: none;
  color: white;
  cursor: pointer;
  font: inherit;
  text-decoration: underline;
}

.item-name {
  font-weight: bold;
  letter-spacing: 1px;
}

.item-price {
  font-size: 0.9rem;
  opacity: 0.8;
}

.remove-btn {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.4);
  cursor: pointer;
  font-family: inherit;
  font-size: 0.7rem;
  text-decoration: underline;
  transition: color 0.3s ease;
}

.qty-btn[aria-disabled='true'],
.remove-btn[aria-disabled='true'],
.retry-btn[aria-disabled='true'] {
  opacity: 0.5;
  cursor: default;
}

.remove-btn:hover:not([aria-disabled='true']) {
  color: #ff4d4d;
}

.cart-footer {
  border-top: 1px solid rgba(255, 255, 255, 0.2);
  padding-top: 30px;
}

.discount {
  margin-bottom: 30px;
}

.discount label {
  display: block;
  margin-bottom: 8px;
  font-size: 0.8rem;
  letter-spacing: 2px;
}

.discount-entry {
  display: flex;
}

.discount-entry input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  background: none;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-right: none;
  border-radius: 0;
  color: white;
  font-family: inherit;
  /* iPhones zoom in on a smaller one. */
  font-size: 1rem;
  letter-spacing: 1px;
  text-transform: uppercase;
}

.discount-entry input:read-only {
  color: rgba(255, 255, 255, 0.7);
}

.discount-btn {
  min-width: 124px;
  padding: 10px 12px;
  background: none;
  border: 1px solid white;
  color: white;
  font-family: inherit;
  font-size: 0.8rem;
  letter-spacing: 1px;
  cursor: pointer;
}

.discount-btn[aria-disabled='true'] {
  opacity: 0.5;
  cursor: default;
}

.discount-btn:hover:not([aria-disabled='true']) {
  background: white;
  color: black;
}

.discount-entry input:focus-visible,
.discount-btn:focus-visible {
  outline: 2px solid white;
  outline-offset: 2px;
}

.discount-message {
  margin: 8px 0 0;
  font-size: 0.8rem;
  letter-spacing: 1px;
}

.discount .retry-btn {
  padding: 0;
  font-size: 0.8rem;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.total-part {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
  font-size: 0.9rem;
  letter-spacing: 1px;
  overflow-wrap: anywhere;
}

.total-part span:last-child {
  flex-shrink: 0;
}

.total {
  display: flex;
  justify-content: space-between;
  font-size: 1.3rem;
  margin-bottom: 40px;
  letter-spacing: 2px;
}

.checkout-btn {
  width: 100%;
  background: white;
  color: black;
  border: none;
  padding: 18px;
  font-family: inherit;
  font-weight: bold;
  font-size: 1.1rem;
  cursor: pointer;
  letter-spacing: 3px;
  transition: all 0.3s ease;
}

.checkout-btn[aria-disabled='true'] {
  opacity: 0.3;
  cursor: not-allowed;
}

.checkout-btn:hover:not([aria-disabled='true']) {
  background: #e0e0e0;
  letter-spacing: 5px;
}

@media (max-width: 768px) {
  .basket-view {
    padding-top: 150px;
  }
}

/* The quantity and REMOVE go under the name, where there's room for them. */
@media (max-width: 480px) {
  .cart-item {
    display: grid;
    grid-template-columns: 72px 1fr auto;
    gap: 12px 16px;
  }

  .item-image {
    grid-row: span 2;
    align-self: start;
  }

  .item-info {
    grid-column: 2 / -1;
  }

  .remove-btn {
    grid-column: 3;
  }
}
</style>
