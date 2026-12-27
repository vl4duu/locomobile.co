<script setup>
import NavBar from "@/components/NavBar.vue";
import CancelledCheckoutNotice from "@/components/CancelledCheckoutNotice.vue";
import ConsentBanner from "@/components/ConsentBanner.vue";
import SiteFooter from "@/components/SiteFooter.vue";
import { onMounted } from 'vue'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { setLenis } from '@/lenis'

gsap.registerPlugin(ScrollTrigger)

onMounted(() => {
  const lenis = new Lenis()
  setLenis(lenis)

  lenis.on('scroll', ScrollTrigger.update)

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000)
  })

  gsap.ticker.lagSmoothing(0)
})
</script>

<template>
  <!-- First in the page, so keyboard and screen reader users meet it first. -->
  <ConsentBanner/>
  <main>
    <NavBar/>
    <CancelledCheckoutNotice/>
    <router-view />
  </main>
  <SiteFooter/>
</template>

<style scoped>
main {
  width: 100%;
  margin: 0;
  padding: 0;
  min-height: 100vh;
}

/* Room to scroll the end of the page clear of the consent bar while it's open. */
footer {
  margin-bottom: var(--consent-bar-height, 0);
}
</style>

<style>
html {
  scroll-padding-bottom: var(--consent-bar-height, 0);
}
</style>
