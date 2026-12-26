<script setup>
import { openConsentSettings } from '@/consent'
</script>

<template>
  <footer class="site-footer">
    <router-link to="/cookies">Cookies</router-link>
    <button type="button" @click="openConsentSettings">Cookie settings</button>
  </footer>
</template>

<style scoped>
.site-footer {
  /* Above the home page's fixed 3D canvas. */
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: center;
  gap: 32px;
  padding: 24px 20px calc(24px + env(safe-area-inset-bottom));
  background: #121212;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
  font-family: 'Courier New', Courier, monospace;
}

a,
button {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 3px;
  background: none;
  border: none;
  color: white;
  font: inherit;
  font-size: 0.85rem;
  text-decoration: underline;
  cursor: pointer;
}

a:focus-visible,
button:focus-visible {
  outline: 2px solid white;
  outline-offset: 3px;
}
</style>
