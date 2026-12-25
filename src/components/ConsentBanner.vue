<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  closeConsentSettings,
  consentChoice,
  consentOpen,
  saveConsent,
  settingsRequests,
} from '@/consent'

const bar = ref(null)
const categories = ref(null)
let opener = null

// The page gets this much extra space at the end, so the bar never hides the
// last thing on it (see App.vue).
const resizeObserver = new ResizeObserver(() => setBarHeight(bar.value?.offsetHeight ?? 0))

function setBarHeight(px) {
  document.documentElement.style.setProperty('--consent-bar-height', `${px}px`)
}

watch(bar, (el, previous) => {
  if (previous) resizeObserver.unobserve(previous)
  if (el) resizeObserver.observe(el)
  else setBarHeight(0)
})

// Move focus only when the visitor asked for the bar. On a first visit it's
// first in the page instead, so it's reached first without interrupting.
watch(settingsRequests, async () => {
  opener = document.activeElement
  await nextTick()
  if (categories.value) categories.value.open = true
  bar.value?.focus({ preventScroll: true })
})

watch(consentOpen, async (open) => {
  if (open || !opener) return
  const target = opener
  opener = null
  await nextTick()
  target.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
  resizeObserver.disconnect()
  setBarHeight(0)
})

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'long' })
}
</script>

<template>
  <section
    v-if="consentOpen"
    ref="bar"
    class="consent-bar"
    aria-labelledby="consent-title"
    tabindex="-1"
    data-lenis-prevent
    @keydown.esc="consentChoice && closeConsentSettings()"
  >
    <div class="consent-inner">
      <div class="consent-text">
        <h2 id="consent-title">Cookies</h2>
        <p>
          We'd like to use optional cookies to see how the shop is used and to fix errors. They stay off
          unless you accept. <router-link to="/cookies">What we store</router-link>
        </p>
        <details ref="categories">
          <summary>The two categories</summary>
          <dl>
            <dt>Necessary <span>Always on</span></dt>
            <dd>Your cart, this choice, product pictures and payment. The shop doesn't work without them.</dd>
            <dt>
              Analytics and error reports
              <span>{{ consentChoice?.analytics ? 'On' : 'Off' }}</span>
            </dt>
            <dd>Which pages are visited, and what went wrong when something breaks. We don't run any of these yet.</dd>
          </dl>
        </details>
        <p v-if="consentChoice">
          You {{ consentChoice.analytics ? 'accepted' : 'rejected' }} optional cookies on
          {{ formatDate(consentChoice.date) }}.
        </p>
      </div>
      <div class="consent-actions">
        <button type="button" class="choice" @click="saveConsent({ analytics: false })">Reject</button>
        <button type="button" class="choice" @click="saveConsent({ analytics: true })">Accept</button>
        <button v-if="consentChoice" type="button" class="close" @click="closeConsentSettings">
          Close without changing
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.consent-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  /* Above the home page's loading screen (10000), so the choice is there from the start. */
  z-index: 10001;
  max-height: 70vh;
  overflow-y: auto;
  padding: 16px 20px calc(16px + env(safe-area-inset-bottom));
  background: #181818;
  border-top: 1px solid rgba(255, 255, 255, 0.4);
  color: white;
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.85rem;
}

.consent-bar:focus {
  outline: none;
}

.consent-inner {
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 32px;
}

.consent-text {
  flex: 1;
}

h2 {
  font-size: 1rem;
  letter-spacing: 2px;
  text-transform: uppercase;
}

.consent-text a {
  color: white;
  text-decoration: underline;
}

details {
  margin: 6px 0;
}

summary {
  width: fit-content;
  padding: 3px 0;
  cursor: pointer;
}

dt {
  margin-top: 8px;
  font-weight: bold;
}

dt span {
  margin-left: 8px;
  padding: 0 6px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  font-size: 0.75rem;
}

dd {
  margin: 0;
}

.consent-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  width: 300px;
}

button {
  min-height: 44px;
  font-family: inherit;
  color: white;
  background: none;
  cursor: pointer;
}

.choice {
  border: 1px solid white;
  font-size: 0.95rem;
  font-weight: bold;
  letter-spacing: 1px;
}

.close {
  grid-column: 1 / -1;
  border: none;
  font-size: 0.8rem;
  text-decoration: underline;
}

.choice:hover {
  background: white;
  color: black;
}

button:focus-visible,
summary:focus-visible,
a:focus-visible {
  outline: 2px solid white;
  outline-offset: 3px;
}

@media (max-width: 768px) {
  .consent-inner {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  .consent-actions {
    width: 100%;
  }
}
</style>
