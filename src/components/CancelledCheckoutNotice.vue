<script setup>
// Stripe sends buyers who cancel a payment to /?canceled=true. The router moves them on to
// the basket if there's something in it, so this is on the home page and the basket page.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { cart } from '@/cart'

const route = useRoute()
const router = useRouter()
const visible = ref(false)
let showTimer

onMounted(() => {
  if (route.query.canceled !== 'true') return
  // Screen readers only announce text added after the live region is in the page.
  showTimer = setTimeout(() => { visible.value = true }, 100)
  // Out of the address, so a refresh doesn't show the message again.
  const { canceled: _, ...query } = route.query
  router.replace({ path: route.path, query, hash: route.hash })
})

onBeforeUnmount(() => clearTimeout(showTimer))
</script>

<template>
  <!-- The live region is always in the page, so screen readers announce the text when it appears. -->
  <div role="status">
    <div v-if="visible" class="cancelled-notice">
      <p>
        Payment cancelled. You haven't been charged.
        <template v-if="cart.items.length">Your basket is saved.</template>
      </p>
      <button type="button" aria-label="Dismiss" @click="visible = false">×</button>
    </div>
  </div>
</template>

<style scoped>
.cancelled-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  max-width: 600px;
  padding: 10px 6px 10px 16px;
  background: #181818;
  border: 1px solid rgba(255, 255, 255, 0.4);
  color: white;
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.9rem;
}

p {
  margin: 0;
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

button:focus-visible {
  outline: 2px solid white;
  outline-offset: 2px;
}
</style>
