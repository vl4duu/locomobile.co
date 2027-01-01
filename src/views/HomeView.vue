<script setup>
import CancelledCheckoutNotice from "@/components/CancelledCheckoutNotice.vue";
import ProductCatalog from "@/components/ProductCatalog.vue";
import {HOME_HEADING} from "@/domain/pageMeta";
import {defineAsyncComponent, ref} from 'vue'

// three.js (~600 KB) lives in its own chunk so it doesn't hold up the rest of the page.
const ThreeGLBScene = defineAsyncComponent(() => import("@/components/ThreeGLBScene.vue"));

const showScene = ref(false);
</script>

<template>
  <div class="home-view">
    <h1 class="heading">{{ HOME_HEADING }}</h1>
    <CancelledCheckoutNotice class="cancelled-region"/>
    <div class="scene-container" :class="{ 'fade-in': showScene }">
      <ThreeGLBScene :visible="showScene" @loaded="showScene = true"/>
    </div>
    <ProductCatalog />
  </div>
</template>

<style scoped>
.home-view {
  width: 100%;
  margin: 0;
  padding: 0;
}

/* For screen readers and search engines: the lettering in the nav bar is a picture. */
.heading {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.cancelled-region {
  position: fixed;
  top: 120px;
  left: 20px;
  right: 20px;
  /* Above the nav bar (9999) and the consent bar (10000). */
  z-index: 10001;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.cancelled-region > :deep(*) {
  pointer-events: auto;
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
</style>
