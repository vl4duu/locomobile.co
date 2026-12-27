<script setup>
// Stripe sends buyers who cancel a payment to /?canceled=true.
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { cart } from '@/cart'

const route = useRoute()
const router = useRouter()
const visible = ref(false)
let showTimer

watch(
  () => route.query.canceled,
  (canceled) => {
    if (canceled !== 'true') return
    // Screen readers only announce text added after the live region is in the page.
    showTimer = setTimeout(() => { visible.value = true }, 100)
    // Out of the address, so a refresh doesn't show the message again.
    const { canceled: _, ...query } = route.query
    router.replace({ path: route.path, query, hash: route.hash })
  },
  { immediate: true },
)

// It belongs to the page the buyer came back to.
watch(
  () => route.path,
  (_, previous) => {
    if (previous === undefined) return
    clearTimeout(showTimer)
    visible.value = false
  },
)

onBeforeUnmount(() => clearTimeout(showTimer))
</script>

<template>
  <!-- The live region is always in the page, so screen readers announce the text when it appears. -->
  <div class="cancelled-region" role="status">
    <div v-if="visible" class="cancelled-notice">
      <p>
        Payment cancelled. You haven't been charged.
        <template v-if="cart.items.length">
          Your cart is saved. <router-link to="/cart">View cart</router-link>
        </template>
      </p>
      <button type="button" aria-label="Dismiss" @click="visible = false">×</button>
    </div>
  </div>
</template>

<style scoped>
.cancelled-region {
  position: fixed;
  top: 120px;
  left: 20px;
  right: 20px;
  /* Above the home page's loading screen (10000), like the consent bar. */
  z-index: 10001;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.cancelled-notice {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 600px;
  padding: 10px 6px 10px 16px;
  background: #181818;
  border: 1px solid rgba(255, 255, 255, 0.4);
  color: white;
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.9rem;
  pointer-events: auto;
}

p {
  margin: 0;
}

a {
  color: white;
  text-decoration: underline;
  white-space: nowrap;
}

button {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  background: none;
  border: none;
  color: white;
  font-size: 1.3rem;
  line-height: 1;
  cursor: pointer;
}

a:focus-visible,
button:focus-visible {
  outline: 2px solid white;
  outline-offset: 2px;
}
</style>
