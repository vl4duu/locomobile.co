<script setup>
import { computed } from 'vue'
import { storefront } from '@/storefront'

const countryNames = new Intl.DisplayNames('en', { type: 'region' })

const text = computed(() => {
  if (!storefront.noShipping) return null
  const { country, shippingCountries } = storefront.noShipping
  const destinations = shippingCountries.map((code) => countryNames.of(code)).join(', ')
  return `We don't ship to your country (${countryNames.of(country.toUpperCase())}) yet. We ship to: ${destinations}. Sending a gift there? You can still order.`
})
</script>

<template>
  <p v-if="text" class="shipping-notice">{{ text }}</p>
</template>

<style scoped>
.shipping-notice {
  margin: 0 0 2rem;
  padding: 12px 16px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: rgba(0, 0, 0, 0.5);
  color: white;
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.9rem;
  line-height: 1.5;
  text-align: left;
}
</style>
