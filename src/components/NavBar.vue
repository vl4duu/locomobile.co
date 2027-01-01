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
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('keydown', onKeydown)
  desktop.addEventListener('change', onWidthChange)
})

onBeforeUnmount(() => {
  closeMenu()
  stopGuard()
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
      :class="{ open: menuOpen }"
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
            <span class="copy" aria-hidden="true">{{ link.label }}</span>
          </span>
        </span>
      </component>
    </nav>

    <router-link to="/basket" class="cart" :aria-label="`Basket, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`">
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
.navbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 9999;
  display: grid;
  /* Equal sides keep the links in the middle of the page. */
  grid-template-columns: 1fr auto 1fr;
  align-items: end;
  height: 104px;
  padding: 0 env(safe-area-inset-right) 4px env(safe-area-inset-left);
  color: white;
  font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
  font-size: 12px;
  line-height: 18px;
  user-select: none;
}

/* The static: moving noise over a dark fade. On its own layer, so its mask doesn't fade the row,
   and it doesn't block clicks on the page below the row. */
.navbar::before {
  content: '';
  position: absolute;
  z-index: -1;
  top: 0;
  left: 0;
  width: 100%;
  height: 180px;
  pointer-events: none;
  background:
    url("data:image/svg+xml,%3Csvg viewBox='0 0 250 250' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3CfeComponentTransfer%3E%3CfeFuncA type='linear' slope='0.22'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E"),
    linear-gradient(
      to bottom,
      rgba(24, 24, 24, 1) 0%,
      rgba(24, 24, 24, 0.98) 6%,
      rgba(24, 24, 24, 0.89) 12%,
      rgba(24, 24, 24, 0.819) 18%,
      rgba(24, 24, 24, 0.73) 24%,
      rgba(24, 24, 24, 0.628) 30%,
      rgba(24, 24, 24, 0.518) 36%,
      rgba(24, 24, 24, 0.407) 42%,
      rgba(24, 24, 24, 0.3) 48%,
      rgba(24, 24, 24, 0.203) 54%,
      rgba(24, 24, 24, 0.122) 60%,
      rgba(24, 24, 24, 0.061) 67%,
      rgba(24, 24, 24, 0.022) 74%,
      rgba(24, 24, 24, 0.005) 82%,
      rgba(24, 24, 24, 0.001) 90%,
      rgba(24, 24, 24, 0) 100%
    );
  background-blend-mode: soft-light;
  backdrop-filter: blur(10px);
  -webkit-mask-image: linear-gradient(
    to bottom,
    black 0%,
    rgba(0, 0, 0, 1) 35%,
    rgba(0, 0, 0, 0.966) 40.7%,
    rgba(0, 0, 0, 0.884) 46.1%,
    rgba(0, 0, 0, 0.771) 51.1%,
    rgba(0, 0, 0, 0.641) 55.9%,
    rgba(0, 0, 0, 0.508) 60.5%,
    rgba(0, 0, 0, 0.381) 64.9%,
    rgba(0, 0, 0, 0.269) 69.2%,
    rgba(0, 0, 0, 0.176) 73.4%,
    rgba(0, 0, 0, 0.106) 77.6%,
    rgba(0, 0, 0, 0.057) 81.9%,
    rgba(0, 0, 0, 0.026) 86.2%,
    rgba(0, 0, 0, 0.009) 90.6%,
    rgba(0, 0, 0, 0) 100%
  );
  mask-image: linear-gradient(
    to bottom,
    black 0%,
    rgba(0, 0, 0, 1) 35%,
    rgba(0, 0, 0, 0.966) 40.7%,
    rgba(0, 0, 0, 0.884) 46.1%,
    rgba(0, 0, 0, 0.771) 51.1%,
    rgba(0, 0, 0, 0.641) 55.9%,
    rgba(0, 0, 0, 0.508) 60.5%,
    rgba(0, 0, 0, 0.381) 64.9%,
    rgba(0, 0, 0, 0.269) 69.2%,
    rgba(0, 0, 0, 0.176) 73.4%,
    rgba(0, 0, 0, 0.106) 77.6%,
    rgba(0, 0, 0, 0.057) 81.9%,
    rgba(0, 0, 0, 0.026) 86.2%,
    rgba(0, 0, 0, 0.009) 90.6%,
    rgba(0, 0, 0, 0) 100%
  );
}

/* Behind the open menu: a solid screen under the static, so the page doesn't show through. */
.navbar.open::after {
  content: '';
  position: fixed;
  z-index: -2;
  inset: 0;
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
  gap: 6px;
  height: 70px;
  margin-left: 22px;
  padding: 0 0 0 16px;
}

/* The pictures have wide transparent sides, which `cover` cuts off. */
.tower {
  width: 38px;
  height: 70px;
  object-fit: cover;
}

.wordmark {
  height: 30px;
  margin-top: 29px;
}

.menu-button {
  display: none;
  align-items: center;
  justify-content: space-between;
  /* Room for "Close", the wider word, so nothing moves when the menu opens. */
  width: calc(2.56em + 29px);
  margin-bottom: 2px; /* 3px lower than .link, which is level with the wordmark. */
  padding: 0 5px;
  border: none;
  font: inherit;
  font-size: 16px;
  cursor: pointer;
}

.plus {
  width: 11px;
  height: 11px;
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
  /* Puts the middle of the text level with the middle of the wordmark's letters. */
  margin-bottom: 5px;
  padding: 0 16px;
}

/* One line high. The roll is two lines: the label and a copy of it. */
.window {
  height: 18px;
  overflow: hidden;
}

.roll,
.label,
.copy {
  display: block;
}

.navbar .cart {
  justify-self: end;
  position: relative;
  width: 44px;
  height: 70px;
  margin-right: 29px;
}

.dollar-sign {
  position: absolute;
  top: 0;
  left: 6px;
  width: 24px;
  height: 70px;
  object-fit: cover;
}

/* Raised at the top right of the dollar sign, like an exponent. */
.cart-count {
  position: absolute;
  top: 8.7px;
  left: 27px;
}

@media (prefers-reduced-motion: no-preference) {
  .navbar::before {
    animation: static-move 0.2s infinite;
  }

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
    grid-template-columns: auto 1fr auto;
  }

  /* Centred between the lettering and the dollar sign as drawn, whose transparent sides differ. */
  .menu-button {
    display: flex;
    justify-self: center;
    position: relative;
    left: 1.2px;
  }

  nav {
    display: none;
    position: fixed;
    top: 104px;
    left: 0;
    right: 0;
    bottom: 0;
    flex-direction: column;
    gap: 4px;
    padding: 17px 16px 16px;
    overflow: hidden auto;
    scroll-padding: 8px; /* Room for a link's focus outline. */
    overscroll-behavior: contain;
    border-bottom: 1px solid rgba(255, 255, 255, 0.2);
  }

  .open nav {
    display: flex;
  }

  .navbar .link {
    flex-shrink: 0;
    height: 61px;
    margin-bottom: 0;
    padding: 8px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.15);
    font-size: 20px;
    line-height: 26px;
  }

  .window {
    height: auto;
  }

  .copy {
    display: none;
  }
}

/* Just enough room between the logo and the cart. */
@media (max-width: 374.98px) {
  .menu-button {
    width: calc(2.56em + 17px);
    padding: 0 1px;
    font-size: 14px;
  }

  .plus {
    width: 9px;
    height: 9px;
  }
}

/* Narrower still, the logo and the cart move towards the edges. */
@media (max-width: 359.98px) {
  .navbar .logo {
    margin-left: 8px;
  }

  .navbar .cart {
    margin-right: 4px;
  }
}

@media (max-width: 767.98px) and (prefers-reduced-motion: no-preference) {
  .open .link {
    animation: row-in 0.3s ease-out calc(var(--row) * 40ms) backwards;
  }
}

@keyframes static-move {
  0% { background-position: 0 0, 0 0; }
  10% { background-position: 10px 10px, 0 0; }
  20% { background-position: -10px 5px, 0 0; }
  30% { background-position: 15px -10px, 0 0; }
  40% { background-position: -5px 15px, 0 0; }
  50% { background-position: 10px -5px, 0 0; }
  60% { background-position: -15px 10px, 0 0; }
  70% { background-position: 5px -15px, 0 0; }
  80% { background-position: -10px -10px, 0 0; }
  90% { background-position: 15px 5px, 0 0; }
  100% { background-position: 0 0, 0 0; }
}

@keyframes row-in {
  from {
    opacity: 0;
    transform: translateX(40px);
  }
}
</style>
