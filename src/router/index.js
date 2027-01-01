import { createRouter, createWebHistory } from 'vue-router'
import { nextTick } from 'vue'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import HomeView from '@/views/HomeView.vue'
import ProductDetailsView from '@/views/ProductDetailsView.vue'
import BasketView from '@/views/BasketView.vue'
import OrderConfirmationView from '@/views/OrderConfirmationView.vue'
import CookiesView from '@/views/CookiesView.vue'
import ComingSoonView from '@/views/ComingSoonView.vue'
import { cart } from '@/cart'
import { getLenis } from '@/lenis'
import { NOT_FOUND_TITLE, SITE_URL, pageMeta } from '@/domain/pageMeta'

const routes = [
  { path: '/', name: 'home', component: HomeView },
  {
    path: '/products/:id',
    name: 'product-details',
    component: ProductDetailsView,
    props: true,
  },
  { path: '/basket', name: 'basket', component: BasketView },
  // The basket's old address. Keeps the query and hash.
  { path: '/cart', redirect: '/basket' },
  { path: '/order-confirmation', name: 'order-confirmation', component: OrderConfirmationView },
  { path: '/cookies', name: 'cookies', component: CookiesView },
  { path: '/about', name: 'about', component: ComingSoonView, props: { title: 'About' } },
  { path: '/music', name: 'music', component: ComingSoonView, props: { title: 'Music' } },
  { path: '/:pathMatch(.*)*', component: HomeView },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// Stripe sends buyers who cancel a payment to /?canceled=true. An empty basket would be
// a dead end, so without items they stay there.
router.beforeEach((to) => {
  if (to.path === '/' && to.query.canceled === 'true' && cart.items.length) {
    return { path: '/basket', query: to.query, hash: to.hash }
  }
})

// "Shop" in the nav bar is /#shop, the catalog on the home page.
function scrollToShop(smooth) {
  const lenis = getLenis()
  if (!lenis) return
  // The offset is the page's scroll-padding-top (App.vue), which Lenis doesn't apply.
  // Lenis measures a new page only after a delay, and until then stops at the old page's end.
  lenis.resize()
  lenis.scrollTo('#shop', { offset: -150, immediate: !smooth })
}

// The first page's title comes with its HTML (netlify/edge-functions/seo.js), except where that doesn't
// run. A product page sets its own title once the product has loaded.
router.afterEach((to, from) => {
  const isFirst = !from.matched.length
  if (!isFirst && to.path === from.path) return
  const isProduct = to.name === 'product-details'
  if (!(isFirst && isProduct)) {
    document.title = isProduct ? 'Locomobile' : (pageMeta(to.path)?.title ?? NOT_FOUND_TITLE)
  }
  // Phones share this address instead of the one in the address bar.
  if (!isFirst) document.querySelector('link[rel=canonical]')?.setAttribute('href', SITE_URL + to.path)
})

router.afterEach((to, from) => {
  const lenis = getLenis()
  const toShop = to.name === 'home' && to.hash === '#shop'
  const fromHome = from.name === 'home'
  if (!(toShop && fromHome)) {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true })
    } else {
      window.scrollTo(0, 0)
    }
  }
  nextTick(() => {
    ScrollTrigger.refresh()
    if (toShop) {
      scrollToShop(fromHome && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    }
  })
})

export default router
