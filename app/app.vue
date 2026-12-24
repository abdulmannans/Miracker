<script setup lang="ts">
import {
  loadAccount,
  offline,
  owner,
  trusted,
  queued,
  forgetActive,
  disableOffline,
  httpCode,
  conflict,
} from '~/utils/offline'
import { checkDevice, connectDevice, deviceMode, disableDevice } from '~/utils/device'
import type { Account } from '#shared/health'

const user = shallowRef<Account | null>(null)
const valetPopup =
  import.meta.dev &&
  import.meta.client &&
  location.origin === 'http://localhost:3000' &&
  location.hash === '#valet' &&
  !!window.opener
const section = ref('')
function configure(part: string) {
  section.value = part
  page.value = 'Settings'
}
const page = ref('Today')
const light = ref(false)
const notice = ref('')
const loading = ref(true)
const setup = computed(() => !user.value?.profile || page.value === 'Settings')
const dashboard = computed(
  () => !valetPopup && !!user.value?.profile && !setup.value && page.value !== 'First import',
)
useHead(() => ({
  title:
    (user.value
      ? (!user.value.profile && page.value !== 'First import' ? 'Setup' : page.value) + ' · '
      : '') + 'Miracker',
  htmlAttrs: { 'data-invert': String(light.value) },
  meta: [{ name: 'theme-color', content: light.value ? '#fbfbf9' : '#080808' }],
}))

async function refresh(next?: string) {
  notice.value = ''
  try {
    const previous = user.value?.scope
    const wasOffline = offline.value
    const loaded = await loadAccount()
    if (previous && loaded.scope !== previous) page.value = 'Today'
    user.value = loaded
    if (previous !== loaded.scope || (wasOffline && !offline.value)) {
      deviceMode.value = 'off'
      if (loaded.scope) void connectDevice(loaded.scope)
    }
    if (next) page.value = next
  } catch (e) {
    if (httpCode(e) === 401) reset()
    else notice.value = message(e)
  } finally {
    loading.value = false
  }
}
function reset() {
  forgetActive()
  deviceMode.value = 'off'
  section.value = ''
  user.value = null
  page.value = 'Today'
}
async function logout() {
  try {
    if (queued.value || offline.value) {
      notice.value = 'Reconnect and sync pending changes before signing out.'
      return
    }
    const id = owner.value
    await send('/api/auth/logout')
    try {
      if (trusted.value) await disableOffline(id)
      await disableDevice(id, true)
      notice.value = ''
    } finally {
      localStorage.setItem('miracker:signout', id + '|' + Date.now())
      reset()
    }
  } catch (e) {
    notice.value = message(e)
  }
}
let timer: ReturnType<typeof setInterval>
function reconnect() {
  if (user.value || offline.value) void refresh()
}
function disconnect() {
  offline.value = true
}
function onStorage(event: StorageEvent) {
  if (event.key === 'miracker:signout' && event.newValue?.split('|')[0] === owner.value) reset()
}
function openToday(e: MessageEvent) {
  if (e.data?.type === 'today' && dashboard.value) page.value = 'Today'
}
onMounted(() => {
  window.addEventListener('online', reconnect)
  window.addEventListener('offline', disconnect)
  window.addEventListener('storage', onStorage)
  navigator.serviceWorker?.addEventListener('message', openToday)
  timer = setInterval(() => {
    if (user.value) void checkDevice(user.value)
    if (navigator.onLine && offline.value && !conflict.value) reconnect()
  }, 20000)
  light.value = localStorage.getItem('miracker-mode') === 'light'
  window.addEventListener('session-ended', reset)
  refresh()
})
onUnmounted(() => {
  clearInterval(timer)
  window.removeEventListener('session-ended', reset)
  window.removeEventListener('online', reconnect)
  window.removeEventListener('offline', disconnect)
  window.removeEventListener('storage', onStorage)
  navigator.serviceWorker?.removeEventListener('message', openToday)
})
watch(page, () => window.scrollTo(0, 0))
watch(light, (v) => localStorage.setItem('miracker-mode', v ? 'light' : 'dark'))
</script>
<template>
  <div class="mi-shell" :data-invert="light">
    <header class="mi-top">
      <div class="mi-brand">
        <svg aria-hidden="true" class="mi-symbol" viewBox="0 0 36 24" fill="currentColor">
          <path d="M0 22 10 2h6L6 22zm10 0L20 2h6L16 22zm10 0L30 2h6L26 22z" />
        </svg>
        Miracker
      </div>
      <AppNav v-if="dashboard" v-model="page" />
      <div class="mi-command">
        <button
          title="Invert black and white"
          aria-label="Invert black and white"
          :aria-pressed="light"
          @click="light = !light"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20">
            <circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.5" fill="none" />
            <path fill="currentColor" d="M10 2a8 8 0 0 0 0 16Z" />
          </svg>
        </button>
        <button
          v-if="user && dashboard"
          aria-label="Account and routine"
          title="Account and routine"
          @click="configure('')"
        >
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.55"
          >
            <circle cx="12" cy="12" r="9.5" />
            <circle cx="12" cy="9" r="3.1" />
            <path d="M5.3 18.5c2.1-6 11.3-6 13.4 0" />
          </svg>
        </button>
        <button v-else-if="user" class="exit" @click="logout">Sign out</button>
      </div>
    </header>
    <SyncStatus v-if="user" :reload="refresh" />
    <div v-if="notice" role="alert" class="feedback">
      {{ notice }} <button class="link" @click="refresh()">Retry</button>
    </div>
    <main v-if="loading" class="narrow mi-tint" role="status">Opening Miracker…</main>
    <AuthScreen v-else-if="!user" @signed-in="refresh('Today')" />
    <ValetSignIn v-else-if="valetPopup" :user="user" />
    <CsvImport
      v-else-if="page === 'First import'"
      :user="user"
      :first="page === 'First import'"
      @close="page = 'Today'"
      @saved="refresh()"
    />
    <AccountSetup
      v-else-if="setup"
      :section="section"
      :user="user"
      @done="refresh(user.profile ? 'Today' : 'First import')"
      @cancel="page = 'Today'"
    />
    <Dashboard
      v-else
      :key="user.scope"
      v-model="page"
      :user="user"
      :reload="refresh"
      @configure="configure"
    />
    <div v-if="dashboard" class="mi-bottom"><AppNav v-model="page" /></div>
  </div>
</template>
