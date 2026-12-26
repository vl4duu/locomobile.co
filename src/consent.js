import { computed, ref, shallowRef, watch } from 'vue'

// The visitor's cookie choice, and the only way to load anything optional
// (analytics, error reports). Never load an optional script or set an optional
// cookie outside watchConsent():
//
//   watchConsent('analytics', (allowed) => {
//     if (allowed) load()
//     else stopAndDeleteCookies() // also called when nothing was ever loaded
//   })

const STORAGE_KEY = 'consent'
// Raise this when the categories, or what they cover, change: everyone is asked again.
const VERSION = 1
const MONTHS_VALID = 6

// Stored shape: { version, date (ISO string), analytics (boolean) }
function isCurrent(choice) {
  if (choice?.version !== VERSION || typeof choice.analytics !== 'boolean') return false
  const expires = new Date(choice.date)
  expires.setMonth(expires.getMonth() + MONTHS_VALID)
  // An unreadable date gives NaN, which fails the comparison, so we ask again.
  return Date.now() < expires.getTime()
}

// Only reads: it also runs when another tab saves, and that tab may be on a newer
// release whose choice this one must not delete.
function readStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null // Storage blocked or unreadable: treat it as no choice.
  }
}

function currentChoice() {
  const stored = readStored()
  return isCurrent(stored) ? stored : null
}

// Runs once, at startup. Keeps a choice saved by a newer release.
function deleteOutdated() {
  if (currentChoice() || readStored()?.version > VERSION) return
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: nothing was saved.
  }
}

deleteOutdated()
const choice = shallowRef(currentChoice())
const settingsOpen = ref(false)

// Goes up each time the visitor asks for the settings, even if the bar is already open.
export const settingsRequests = ref(0)

// null until the visitor has chosen.
export const consentChoice = computed(() => choice.value)
export const consentOpen = computed(() => settingsOpen.value || !choice.value)

export function hasConsent(category) {
  if (category === 'necessary') return true
  return isCurrent(choice.value) && choice.value[category] === true
}

// Calls `callback(allowed)` right away, then each time the answer changes,
// including when consent is withdrawn (here or in another tab). Returns a stop function.
export function watchConsent(category, callback) {
  return watch(() => hasConsent(category), (allowed) => callback(allowed), {
    immediate: true,
    flush: 'sync',
  })
}

export function saveConsent({ analytics }) {
  const next = { version: VERSION, date: new Date().toISOString(), analytics }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage blocked: the choice still holds until the page is reloaded.
  }
  choice.value = next
  settingsOpen.value = false
}

export function openConsentSettings() {
  settingsOpen.value = true
  settingsRequests.value += 1
}

export function closeConsentSettings() {
  settingsOpen.value = false
}

// Follow a choice made in another tab. `key` is null when all storage was cleared.
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY || e.key === null) choice.value = currentChoice()
})

// A choice can run out while a tab stays open, so check when the visitor returns to it.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && choice.value && !isCurrent(choice.value)) {
    choice.value = null
  }
})
