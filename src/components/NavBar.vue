<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { cart } from '@/cart'
import { getLenis } from '@/lenis'
import MarkerNumber from '@/components/MarkerNumber.vue'
import radioTower from '@/assets/images/radio-tower.png'
import wordmark from '@/assets/images/locomobile-title.png'
import dollarSign from '@/assets/images/white-dollar-sign.png'

// `to` for a page of this site, `href` for an email address or another site.
const links = [
  { label: 'Shop', to: '/#shop' },
  { label: 'About', to: '/about' },
  { label: 'Music', to: '/music' },
  { label: 'Contact', href: 'mailto:orders@locomobile.co' },
]

function linkProps({ to, href }) {
  if (to) return { to }
  return href.startsWith('http') ? { href, target: '_blank', rel: 'noopener' } : { href }
}

const cartCount = computed(() => cart.items.reduce((sum, item) => sum + item.quantity, 0))

// The bar is see-through at the top of the page and solid once content runs under it.
const scrolled = ref(false)
const onScroll = () => { scrolled.value = window.scrollY > 10 }

// Below 768px the links are in a menu that covers the page under the bar.
const menuOpen = ref(false)
const bar = ref(null)
const nav = ref(null)
const menuButton = ref(null)
const desktop = window.matchMedia('(min-width: 768px)')

function openMenu() {
  menuOpen.value = true
  document.documentElement.classList.add('menu-open')
  getLenis()?.stop()
}

function closeMenu() {
  if (!menuOpen.value) return
  // The links are about to be hidden, so focus can't stay on them.
  if (nav.value.contains(document.activeElement)) menuButton.value.focus({ preventScroll: true })
  menuOpen.value = false
  document.documentElement.classList.remove('menu-open')
  getLenis()?.start()
}

function onPointerDown({ target }) {
  if (!nav.value.contains(target) && !menuButton.value.contains(target)) closeMenu()
}

// Tabbing out of the bar would move focus to something behind the menu.
function onFocusIn({ target }) {
  if (!bar.value.contains(target)) closeMenu()
}

function onKeydown({ key }) {
  if (key === 'Escape') closeMenu()
}

// From 768px up the button is hidden and loses focus, in some browsers before this runs.
function onWidthChange() {
  if (menuOpen.value && [menuButton.value, document.body].includes(document.activeElement)) {
    nav.value.querySelector('a').focus({ preventScroll: true })
  }
  closeMenu()
}

// Before the router scrolls, which Lenis ignores while it's stopped. Covers the back button.
const stopGuard = useRouter().beforeEach(() => closeMenu())

onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('keydown', onKeydown)
  desktop.addEventListener('change', onWidthChange)
})

onBeforeUnmount(() => {
  closeMenu()
  stopGuard()
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('focusin', onFocusIn)
  document.removeEventListener('keydown', onKeydown)
  desktop.removeEventListener('change', onWidthChange)
})
</script>

<template>
  <!-- Any link closes the menu, on capture, so the page can scroll again before the router reacts. -->
  <header
      ref="bar"
      class="navbar"
      :class="{ solid: scrolled || menuOpen, open: menuOpen }"
      @click.capture="$event.target.closest('a') && closeMenu()"
  >
    <router-link to="/" class="logo" aria-label="Locomobile, home">
      <img :src="radioTower" alt="" class="tower" draggable="false"/>
      <img :src="wordmark" alt="" class="wordmark" draggable="false"/>
    </router-link>

    <button
        ref="menuButton"
        type="button"
        class="menu-button"
        aria-controls="main-menu"
        :aria-expanded="menuOpen"
        @click="menuOpen ? closeMenu() : openMenu()"
    >
      {{ menuOpen ? 'Close' : 'Menu' }}<span class="plus"></span>
    </button>

    <nav id="main-menu" ref="nav" aria-label="Main" data-lenis-prevent>
      <component
          :is="link.to ? RouterLink : 'a'"
          v-for="(link, i) in links"
          :key="link.label"
          v-bind="linkProps(link)"
          class="link"
          :style="{ '--row': i }"
      >
        <span class="window">
          <span class="roll">
            <span class="label">{{ link.label }}</span>
            <span class="pixel-copy" aria-hidden="true">{{ link.label }}</span>
          </span>
        </span>
      </component>
    </nav>

    <router-link to="/cart" class="cart" :aria-label="`Cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`">
      <img :src="dollarSign" alt="" class="dollar-sign" draggable="false"/>
      <span v-if="cartCount" class="cart-count">
        <MarkerNumber :text="cartCount > 99 ? '99+' : String(cartCount)"/>
      </span>
    </router-link>
  </header>
</template>

<style>
/* Keeps the page still behind the open menu. The gutter keeps it from shifting sideways. */
html.menu-open {
  overflow: hidden;
  scrollbar-gutter: stable;
}
</style>

<style scoped>
@font-face {
  font-family: 'Pixelify Sans';
  src: url('@/assets/fonts/PixelifySans-Regular-latin.woff2') format('woff2');
  font-weight: 400;
  font-display: swap;
}

.navbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 9999;
  display: grid;
  /* Equal sides keep the links in the middle of the page. */
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  height: var(--nav-height);
  padding: 0 env(safe-area-inset-right) 0 env(safe-area-inset-left);
  color: white;
  font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
  font-size: 12px;
  line-height: 18px;
  user-select: none;
}

.navbar.solid {
  background: var(--color-background);
}

/* Above the cookie bar and the cancelled-payment message, which would cover the links. */
.navbar.open {
  z-index: 10002;
}

.navbar a,
.menu-button {
  height: 44px;
  background: none;
  color: white;
  transition: none;
}

.navbar a:focus-visible,
.menu-button:focus-visible {
  outline: 2px solid white;
  outline-offset: 2px;
}

.navbar .logo {
  justify-self: start;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: 8px;
  padding: 0 8px;
}

/* The pictures have wide transparent sides, which `cover` cuts off. */
.tower {
  width: 26px;
  height: 48px;
  object-fit: cover;
}

.wordmark {
  height: 26px;
}

.menu-button {
  display: none;
  align-items: center;
  gap: 8px;
  padding: 0 8px;
  border: none;
  font: inherit;
  cursor: pointer;
}

.plus {
  width: 8px;
  height: 8px;
  background:
    linear-gradient(currentColor 0 0) center / 100% 1px no-repeat,
    linear-gradient(currentColor 0 0) center / 1px 100% no-repeat;
}

.open .plus {
  transform: rotate(45deg);
}

nav {
  display: flex;
}

.navbar .link {
  display: flex;
  align-items: center;
  padding: 0 16px;
}

/* One line high. The roll is two lines: the label, and a copy of it in the pixel font. */
.window {
  height: 18px;
  overflow: hidden;
}

.roll,
.label,
.pixel-copy {
  display: block;
}

.pixel-copy {
  font-family: 'Pixelify Sans', monospace;
}

.navbar .cart {
  justify-self: end;
  position: relative;
  width: 48px;
  margin-right: 4px;
}

.dollar-sign {
  position: absolute;
  top: -5px;
  left: 10px;
  width: 18px;
  height: 54px;
  object-fit: cover;
}

/* Raised at the top right of the dollar sign, like an exponent. */
.cart-count {
  position: absolute;
  top: 1px;
  left: 27px;
}

@media (prefers-reduced-motion: no-preference) {
  .plus {
    transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .roll {
    transition: transform 0.25s ease-out;
  }
}

@media (prefers-reduced-motion: no-preference) and (min-width: 768px) {
  .link:focus-visible .roll {
    transform: translateY(-50%);
    transition-duration: 0.35s;
  }
}

@media (prefers-reduced-motion: no-preference) and (min-width: 768px) and (hover: hover) {
  .link:hover .roll {
    transform: translateY(-50%);
    transition-duration: 0.35s;
  }
}

@media (max-width: 767.98px) {
  .navbar {
    grid-template-columns: 1fr auto auto;
  }

  .menu-button {
    display: flex;
  }

  nav {
    position: fixed;
    top: var(--nav-height);
    left: 0;
    right: 0;
    bottom: 0;
    /* Not display: none, so the pixel font is loaded before the menu opens. */
    visibility: hidden;
    flex-direction: column;
    gap: 4px;
    padding: 16px;
    overflow: hidden auto;
    overscroll-behavior: contain;
    background: var(--color-background);
    border: solid rgba(255, 255, 255, 0.2);
    border-width: 1px 0;
  }

  .open nav {
    visibility: visible;
  }

  .navbar .link {
    flex-shrink: 0;
    height: 61px;
    padding: 8px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.15);
    font-family: 'Pixelify Sans', monospace;
    font-size: 20px;
    line-height: 26px;
  }

  .window {
    height: auto;
  }

  .pixel-copy {
    display: none;
  }
}

@media (max-width: 767.98px) and (prefers-reduced-motion: no-preference) {
  .open .link {
    animation: row-in 0.3s ease-out calc(var(--row) * 40ms) backwards;
  }
}

@keyframes row-in {
  from {
    opacity: 0;
    transform: translateX(40px);
  }
}
</style>
