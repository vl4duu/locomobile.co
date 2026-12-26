<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import wordmark from '@/assets/images/locomobile-title.png'

// Screen readers announce a status when its text changes, not when it arrives already filled in.
const message = ref('')
let messageTimer
onMounted(() => {
  messageTimer = setTimeout(() => { message.value = 'Loading' }, 100)
})
onBeforeUnmount(() => clearTimeout(messageTimer))
</script>

<template>
  <div class="loading-screen">
    <div class="wordmark"><img :src="wordmark" alt=""></div>
    <span class="status" role="status">{{ message }}</span>
  </div>
</template>

<style scoped>
.loading-screen {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #000;
  /* On small phones the cookie bar covers the middle: move the wordmark up just enough to clear it. */
  padding-bottom: max(0px, calc(2 * var(--consent-bar-height, 0px) + 100px - 100dvh));
}

/* The image is 502px wide: at 250px it stays sharp on high-resolution screens. */
.wordmark {
  position: relative;
  width: min(250px, 60%);
}

.wordmark img {
  display: block;
  width: 100%;
}

/* TV static over the wordmark. The specks are black, so they show on the white letters and not on the background. */
.wordmark::after {
  content: '';
  position: absolute;
  inset: 0;
  background: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' width='200' height='200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n' x='0' y='0' width='1' height='1'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 4 0 0 0 -1.6'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)'/%3E%3C/svg%3E");
  opacity: 0;
  animation: static-shift 0.8s steps(1) infinite, static-swell 3s ease-in-out infinite;
}

.status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@keyframes static-shift {
  0% { background-position: 0 0; }
  12.5% { background-position: 67px 121px; }
  25% { background-position: 143px 38px; }
  37.5% { background-position: 29px 171px; }
  50% { background-position: 181px 83px; }
  62.5% { background-position: 97px 13px; }
  75% { background-position: 11px 109px; }
  87.5% { background-position: 157px 151px; }
}

@keyframes static-swell {
  0%, 45%, 100% { opacity: 0; }
  72% { opacity: 0.32; }
}

@media (prefers-reduced-motion: reduce) {
  .wordmark::after {
    animation: none;
  }
}
</style>
