<script setup lang="ts">
import type { Account } from '#shared/health'
const props = defineProps<{ user?: Account }>()
const emit = defineEmits<{ signedIn: [] }>()
const local = 'http://localhost:3000'
const valet = 'https://miracker.test'
const error = ref('')
const busy = ref(false)
let popup: Window | null = null
function openSignIn() {
  error.value = ''
  if (popup && !popup.closed) return popup.focus()
  popup = window.open(local + '/#valet', '_blank', 'popup,width=520,height=720')
  if (!popup) error.value = 'Allow the sign-in window for miracker.test and try again.'
}
async function approve() {
  if (!window.opener || window.opener.closed) {
    error.value = 'Reopen the sign-in window from miracker.test.'
    return
  }
  busy.value = true
  try {
    const { code } = await rawSend<{ code: string }>(
      '/api/auth/valet',
      { action: 'approve' },
      props.user!.scope,
    )
    window.opener.postMessage({ type: 'miracker:valet', code }, valet)
    window.close()
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
  }
}
async function receive(event: MessageEvent) {
  if (!popup || event.source !== popup || event.origin !== local || event.data?.type !== 'miracker:valet')
    return
  popup = null
  busy.value = true
  try {
    await rawSend('/api/auth/valet', { action: 'redeem', code: event.data.code })
    emit('signedIn')
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
  }
}
onMounted(() => {
  if (!props.user) window.addEventListener('message', receive)
})
onUnmounted(() => window.removeEventListener('message', receive))
</script>
<template>
  <main v-if="user" class="narrow stack">
    <h1>Sign in to miracker.test?</h1>
    <p class="mi-note">Continue as {{ user.email }} on this Mac. Close this window to cancel.</p>
    <button type="button" class="mi-cta" :disabled="busy" @click="approve">Continue to miracker.test</button>
  </main>
  <div v-else class="stack">
    <button type="button" class="mi-cta" :disabled="busy" @click="openSignIn">Continue via localhost</button>
    <small class="mi-tint">Use Google or your existing Miracker session in a separate window.</small>
  </div>
  <div v-if="error" role="alert">{{ error }}</div>
</template>
