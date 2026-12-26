<script setup>
import ProductCatalog from "@/components/ProductCatalog.vue";
import {defineAsyncComponent, onBeforeUnmount, ref} from 'vue'
import LoadingAnimation from "@/components/LoadingAnimation.vue";

// three.js (~600 KB) lives in its own chunk so it doesn't hold up the rest of the page.
const ThreeGLBScene = defineAsyncComponent(() => import("@/components/ThreeGLBScene.vue"));

const FADE_OUT_MS = 500; // same as .loading-leave-active below
const MAX_LOADING_MS = 4000;

const loading = ref(true);
const showScene = ref(false);

// The scene may load late or never, so the loading screen is gone by MAX_LOADING_MS either way.
const limitTimer = setTimeout(() => {
  loading.value = false;
}, MAX_LOADING_MS - FADE_OUT_MS);
let sceneTimer;

const handleLoadEnd = function () {
  // Wait for the loading screen to fade out, then 1 more second. If it has already left, show the scene now.
  const delay = loading.value ? FADE_OUT_MS + 1000 : 0;
  clearTimeout(limitTimer);
  clearTimeout(sceneTimer);
  loading.value = false;
  sceneTimer = setTimeout(() => {
    showScene.value = true;
  }, delay);
}

onBeforeUnmount(() => {
  clearTimeout(limitTimer);
  clearTimeout(sceneTimer);
})
</script>

<template>
  <div class="home-view">
    <div class="scene-container" :class="{ 'fade-in': showScene }">
      <ThreeGLBScene :visible="showScene" @loaded="handleLoadEnd"/>
    </div>
    <Transition name="loading">
      <LoadingAnimation v-if="loading"/>
    </Transition>
    <ProductCatalog />
  </div>
</template>

<style scoped>
.home-view {
  width: 100%;
  margin: 0;
  padding: 0;
}

.scene-container {
  opacity: 0;
  height: 100vh;
  width: 100%;
  position: relative;
  z-index: 1;
}

/* Otherwise the scene appears in blocks (ThreeGLBScene.vue), which replace the fade. */
@media (prefers-reduced-motion: reduce) {
  .scene-container {
    transition: opacity 0.6s ease;
  }
}

.scene-container.fade-in {
  opacity: 1;
}

.loading-leave-active {
  transition: opacity 0.5s ease;
  pointer-events: none;
}

.loading-leave-to {
  opacity: 0;
}
</style>
