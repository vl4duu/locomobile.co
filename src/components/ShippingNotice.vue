<template>
  <!-- data-nosnippet keeps this out of Google's results: Google visits from a country we don't ship to.
       It doesn't work on a <p>. -->
  <div class="shipping-notice" data-nosnippet><slot /></div>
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
