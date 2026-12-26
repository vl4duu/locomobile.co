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
    <img class="wordmark" :src="wordmark" alt="">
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
  width: min(250px, 60%);
}

/* Fades a black cover over the wordmark, because an image with animated opacity can be drawn less sharply. */
.loading-screen::after {
  content: '';
  position: absolute;
  inset: 0;
  background: #000;
  opacity: 0;
  animation: wordmark-dim 3s ease-in-out infinite;
}

.status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@keyframes wordmark-dim {
  0%, 45%, 100% { opacity: 0; }
  72% { opacity: 0.4; }
}

@media (prefers-reduced-motion: reduce) {
  .loading-screen::after {
    animation: none;
  }
}
</style>
