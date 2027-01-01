<script setup>
// Everything the site stores or contacts. Keep it complete: add an entry in the
// same change that adds a new host, cookie or localStorage key.
const groups = [
  {
    title: 'Information stored on your device',
    intro: 'We use your browser\'s local storage, which works in a similar way to a cookie, for the following:',
    entries: [
      {
        name: 'Shopping cart',
        where: 'Local storage: "cart" and "discount"',
        purpose: 'Keeps the products, quantities and prices in your cart, and your discount code if you enter one, so they are still there when you return.',
        kept: 'Until your order is confirmed, you remove the items or you clear your browser data.',
      },
      {
        name: 'Checkout reference',
        where: 'Local storage: "checkout"',
        purpose: 'Remembers which payment page your cart was sent to, so the cart is emptied once that order is confirmed.',
        kept: 'Until the order is confirmed, you start another checkout or you clear your browser data.',
      },
      {
        name: 'Cookie choice',
        where: 'Local storage: "consent"',
        purpose: 'Records whether you accepted or rejected optional cookies, and the date of your choice.',
        kept: 'Valid for 6 months, then deleted the next time you visit, when we ask you again.',
      },
    ],
  },
  {
    title: 'Service providers',
    intro:
      'We rely on the providers below to run the shop. When your browser connects to one of them, it receives technical information such as your IP address and browser type. Each provider\'s own policy explains how it handles that information and how long it keeps it.',
    entries: [
      {
        name: 'Netlify',
        where: 'This website',
        purpose: 'Hosts this website and delivers its pages to your browser. It also works out your country from your IP address, so the shop can show prices in your currency and tell you whether we ship to you.',
        kept: 'Set by Netlify.',
        link: { text: 'Netlify privacy policy', href: 'https://www.netlify.com/privacy/' },
      },
      {
        name: 'Render',
        where: "Our shop's server",
        purpose: "Hosts the server that provides products and prices, checks discount codes, starts checkout and displays your order confirmation. It receives your country to choose the currency. It does not set cookies.",
        kept: 'Set by Render.',
        link: { text: 'Render privacy policy', href: 'https://render.com/privacy' },
      },
      {
        name: 'Printify',
        where: 'images-api.printify.com',
        purpose:
          'Makes our products and supplies their images. A security cookie, "__cf_bm", is set to distinguish people from automated traffic.',
        kept: '"__cf_bm" expires after 30 minutes. Other records: set by Printify.',
        link: { text: 'Printify privacy policy', href: 'https://printify.com/privacy-policy/' },
      },
      {
        name: 'Stripe',
        where: 'checkout.stripe.com',
        purpose:
          'Processes your payment securely. Your browser connects to Stripe only when you proceed to checkout. Stripe sets its own cookies on its payment page.',
        kept: 'Set by Stripe and listed in its cookie policy.',
        link: { text: 'Stripe cookie policy', href: 'https://stripe.com/legal/cookies-policy' },
      },
    ],
  },
]
</script>

<template>
  <!-- Keep "cookie", "consent" and "gdpr" out of class names and ids here: cookie-popup blockers hide
       elements by name on every site, and they hid this whole page when its class was "cookies-view". -->
  <div class="notice-page">
    <div class="container">
      <h1>Cookie Notice</h1>
      <!-- Change this date whenever the content of this page changes. -->
      <p>Last updated: 1 January 2027</p>
      <p>
        This notice explains how LocoMobile uses cookies and similar technologies, why we use them, and the
        choices available to you.
      </p>

      <section>
        <h2>What are cookies?</h2>
        <p>
          Cookies are small text files that a website places on your device. Similar technologies, such as your
          browser's local storage, do the same job in a different way. In this notice, "cookies" refers to both.
        </p>
      </section>

      <section>
        <h2>How we use cookies</h2>
        <h3>Strictly necessary</h3>
        <p>
          These make core features work, including your cart, product images and secure payment. Parts of
          the shop may not work properly without them, so they don't require your consent and can't be switched off
          in "Cookie settings".
        </p>
        <h3>Analytics and performance (optional)</h3>
        <p>
          These would help us understand how the shop is used and find faults. We don't use any at present. If we
          introduce them, we will list them in this notice first, and they will run only with your consent.
        </p>
      </section>

      <section v-for="group in groups" :key="group.title">
        <h2>{{ group.title }}</h2>
        <p v-if="group.intro">{{ group.intro }}</p>
        <article v-for="entry in group.entries" :key="entry.name">
          <h3>{{ entry.name }}</h3>
          <dl>
            <dt>Location</dt>
            <dd>{{ entry.where }}</dd>
            <dt>Purpose</dt>
            <dd>{{ entry.purpose }}</dd>
            <dt>Retention</dt>
            <dd>{{ entry.kept }}</dd>
          </dl>
          <a v-if="entry.link" :href="entry.link.href" target="_blank" rel="noopener">{{ entry.link.text }}</a>
        </article>
      </section>

      <section>
        <h2>Managing your choices</h2>
        <p>
          You can accept, reject or withdraw your consent to optional cookies at any time by selecting "Cookie
          settings" at the bottom of any page. Rejecting them does not affect your ability to shop with us. We
          ask for your choice again after 6 months, or sooner if our cookie categories change.
        </p>
        <p>
          You can also delete or block cookies in your browser's settings. If you block strictly necessary
          cookies, parts of the shop, such as your cart, may not work as expected.
        </p>
      </section>

      <section>
        <h2>Changes to this notice</h2>
        <p>
          We update this notice when the cookies or providers we use change. The date at the top of this page
          shows when it was last revised.
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.notice-page {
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

p {
  margin-bottom: 12px;
}

p + h3 {
  margin-top: 20px;
}

article {
  padding: 20px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

h3 {
  margin: 0 0 8px;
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
  .notice-page {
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
