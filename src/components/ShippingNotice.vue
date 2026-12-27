<script setup>
import { storefront } from '@/storefront'
</script>

<template>
  <p v-if="storefront.noShipping" class="shipping-notice"><slot /></p>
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
