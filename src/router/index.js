import { createRouter, createWebHistory } from 'vue-router'
import { nextTick } from 'vue'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import HomeView from '@/views/HomeView.vue'
import ProductDetailsView from '@/views/ProductDetailsView.vue'
import PayList from '@/views/PayList.vue'
import OrderConfirmationView from '@/views/OrderConfirmationView.vue'
import CookiesView from '@/views/CookiesView.vue'
import { cart } from '@/cart'
import { getLenis } from '@/lenis'

const routes = [
  { path: '/', name: 'home', component: HomeView },
  {
    path: '/products/:id',
    name: 'product-details',
    component: ProductDetailsView,
    props: true,
  },
  { path: '/cart', name: 'cart', component: PayList },
  { path: '/order-confirmation', name: 'order-confirmation', component: OrderConfirmationView },
  { path: '/cookies', name: 'cookies', component: CookiesView },
  { path: '/:pathMatch(.*)*', component: HomeView },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// Stripe sends buyers who cancel a payment to /?canceled=true. An empty cart page would be
// a dead end, so without items they stay there.
router.beforeEach((to) => {
  if (to.path === '/' && to.query.canceled === 'true' && cart.items.length) {
    return { path: '/cart', query: to.query, hash: to.hash }
  }
})

router.afterEach(() => {
  const lenis = getLenis()
  if (lenis) {
    lenis.scrollTo(0, { immediate: true })
  } else {
    window.scrollTo(0, 0)
  }
  nextTick(() => {
    ScrollTrigger.refresh()
  })
})

export default router
