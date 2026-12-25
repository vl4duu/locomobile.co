<script setup>
import { API_BASE_URL } from '@/config'

// The host this build really calls, so the page can't fall out of step with it.
const apiHost = new URL(API_BASE_URL || '/', window.location.origin).host

// Everything the site stores or contacts. Keep it complete: add an entry in the
// same change that adds a new host, cookie or localStorage key.
const groups = [
  {
    title: 'Saved in your browser',
    entries: [
      {
        name: 'Your cart',
        where: 'Local storage, under the name "cart"',
        purpose:
          'Remembers the products, quantities and prices in your cart, so they are still there when you come back.',
        kept: 'Until you remove the items or clear your browser data.',
      },
      {
        name: 'Your cookie choice',
        where: 'Local storage, under the name "consent"',
        purpose: 'Remembers whether you accepted or rejected optional cookies, and when.',
        kept: 'We ask again after 6 months. The old choice is deleted on your first visit after that. We also ask again if the categories change.',
      },
    ],
  },
  {
    title: 'Other services your browser contacts',
    intro: 'Like any website, each of these sees your IP address and browser type when your browser contacts it.',
    entries: [
      {
        name: 'Product pictures',
        where: 'images-api.printify.com (Printify, which makes our products)',
        purpose:
          'Shows the product pictures. Printify\'s network also sets a security cookie, "__cf_bm", which tells people from bots.',
        kept: 'The cookie lasts 30 minutes. Printify decides how long it keeps its own records.',
        link: { text: "Printify's privacy policy", href: 'https://printify.com/privacy-policy/' },
      },
      {
        name: "Our shop's server",
        where: `${apiHost} (hosted by Render)`,
        purpose: 'Sends the products and prices, starts your checkout, and shows your order confirmation.',
        kept: 'It sets no cookies. Render decides how long it keeps its own connection records.',
        link: { text: "Render's privacy policy", href: 'https://render.com/privacy' },
      },
      {
        name: 'Payment',
        where: "checkout.stripe.com (Stripe's checkout page)",
        purpose:
          "Takes your payment. Your browser contacts Stripe only after you press Checkout. You're then on Stripe's page, which sets its own cookies.",
        kept: 'Stripe decides, and lists it in its cookie policy.',
        link: { text: "Stripe's cookie policy", href: 'https://stripe.com/legal/cookies-policy' },
      },
    ],
  },
]
</script>

<template>
  <div class="cookies-view">
    <div class="container">
      <h1>Cookies</h1>
      <p>
        This page lists what the shop saves in your browser and which other services your browser contacts.
        To change your mind at any time, use "Cookie settings" at the bottom of any page.
      </p>

      <section v-for="group in groups" :key="group.title">
        <h2>{{ group.title }}</h2>
        <p v-if="group.intro">{{ group.intro }}</p>
        <article v-for="entry in group.entries" :key="entry.name">
          <h3>{{ entry.name }}</h3>
          <dl>
            <dt>Where</dt>
            <dd>{{ entry.where }}</dd>
            <dt>Why</dt>
            <dd>{{ entry.purpose }}</dd>
            <dt>How long</dt>
            <dd>{{ entry.kept }}</dd>
          </dl>
          <a v-if="entry.link" :href="entry.link.href" target="_blank" rel="noopener">{{ entry.link.text }}</a>
        </article>
      </section>

      <section>
        <h2>Optional: analytics and error reports</h2>
        <p>
          We don't use any yet. If we add some, they'll be listed here first, and they'll run only if you
          accept optional cookies.
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.cookies-view {
  min-height: 100vh;
  padding: 200px 0 60px;
  color: white;
  background: #121212;
  font-family: 'Courier New', Courier, monospace;
}

.container {
  max-width: 760px;
  margin: 0 auto;
  padding: 40px 20px;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

h1 {
  margin-bottom: 20px;
  font-size: 1.5rem;
  letter-spacing: 4px;
  text-transform: uppercase;
}

h2 {
  margin: 40px 0 10px;
  font-size: 1.15rem;
  font-weight: bold;
}

article {
  padding: 20px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

h3 {
  margin-bottom: 8px;
  font-size: 1rem;
  font-weight: bold;
}

dl {
  display: grid;
  grid-template-columns: 90px 1fr;
  gap: 6px 16px;
}

dt {
  color: rgba(255, 255, 255, 0.7);
}

dd {
  margin: 0;
  overflow-wrap: anywhere;
}

a {
  display: inline-block;
  margin-top: 8px;
  color: white;
  text-decoration: underline;
}

a:focus-visible {
  outline: 2px solid white;
  outline-offset: 3px;
}

@media (max-width: 768px) {
  .cookies-view {
    padding-top: 150px;
  }

  dl {
    grid-template-columns: 1fr;
    gap: 0;
  }

  dd {
    margin-bottom: 8px;
  }
}
</style>
