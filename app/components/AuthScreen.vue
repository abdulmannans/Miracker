<script setup lang="ts">
const emit = defineEmits<{ signedIn: [] }>()
const dev = import.meta.dev
const valet = dev && import.meta.client && location.origin === 'https://miracker.test'
const clientId = useRuntimeConfig().public.googleClientId
const props = defineProps<{ signupFirst: boolean; popup: boolean }>()
const signup = ref(props.signupFirst)
const email = ref('')
const password = ref('')
const reveal = ref(false)
const pending = ref(false)
const error = ref('')
const googleBox = ref<HTMLDivElement>()
const failed = ref(false)
type GoogleId = {
  initialize: (o: {
    client_id: string
    nonce: string
    callback: (token: { credential: string }) => void
  }) => void
  renderButton: (box: HTMLElement, opts: Record<string, unknown>) => void
}
function googleApi() {
  return (window as Window & { google?: { accounts: { id: GoogleId } } }).google?.accounts.id
}
async function prepare() {
  if (!clientId || !googleBox.value) return
  failed.value = false
  try {
    if (!googleApi())
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script')
        script.referrerPolicy = 'strict-origin-when-cross-origin'
        script.src = 'https://accounts.google.com/gsi/client'
        script.onload = () => resolve()
        script.onerror = reject
        document.head.appendChild(script)
      })
    const { nonce } = await send<{ nonce: string }>('/api/auth/google', { action: 'prepare' })
    if (!googleBox.value) return
    const api = googleApi()!
    api.initialize({ client_id: clientId, nonce, callback: ({ credential }) => authenticate(credential) })
    googleBox.value.replaceChildren()
    api.renderButton(googleBox.value, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      width: Math.min(400, googleBox.value.clientWidth),
    })
  } catch {
    failed.value = true
  }
}
onMounted(prepare)
async function authenticate(credential?: string) {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    if (credential) await send('/api/auth/google', { credential })
    else
      await send('/api/auth/email', {
        email: email.value,
        password: password.value,
        action: signup.value ? 'signup' : 'login',
      })
    password.value = ''
    emit('signedIn')
  } catch (e) {
    error.value = message(e)
    if (credential) await prepare()
  } finally {
    pending.value = false
  }
}
function changeMode() {
  signup.value = !signup.value
  error.value = ''
  password.value = ''
  reveal.value = false
}
</script>
<template>
  <main class="access">
    <aside class="cover" aria-hidden="true">
      <div>Your week,<br /><span>in motion.</span></div>
      <ThreadChart :values="[11, 27, 19, 41, 15, 32, 22]" hero />
      <div class="mi-code days">
        <span v-for="day in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']" :key="day">{{ day }}</span>
      </div>
    </aside>
    <form class="access-form stack" @submit.prevent="authenticate()">
      <h1>{{ signup ? 'Create account' : 'Welcome back' }}</h1>
      <small class="mi-tint" v-if="signup"
        >By creating an account you agree to our <a class="link" href="/terms">Terms of service</a>. See how
        we use your data in the <a class="link" href="/privacy">Privacy policy</a>.</small
      >
      <ValetSignIn v-if="valet" @signed-in="emit('signedIn')" />
      <div v-else-if="clientId">
        <div ref="googleBox" class="google" />
        <button v-if="failed" type="button" class="link" @click="prepare">Retry Google sign-in</button>
      </div>
      <div v-if="valet || clientId" class="divider mi-tint">or use email</div>
      <label
        >Email address<input
          v-model.trim="email"
          type="email"
          autocomplete="email"
          maxlength="254"
          placeholder="you@example.com"
          required
      /></label>
      <label
        >Password
        <span class="secret">
          <input
            v-model="password"
            :type="reveal ? 'text' : 'password'"
            :autocomplete="signup ? 'new-password' : 'current-password'"
            minlength="12"
            maxlength="72"
            :placeholder="signup ? 'At least 12 characters' : 'Enter password'"
            required
          />
          <button
            type="button"
            class="mi-tint"
            :aria-label="reveal ? 'Hide password' : 'Show password'"
            @click="reveal = !reveal"
          >
            {{ reveal ? 'Hide' : 'Show' }}
          </button>
        </span>
      </label>
      <div v-if="error" role="alert">{{ error }}</div>
      <button class="mi-cta" :disabled="pending">
        {{ pending ? 'Please wait…' : signup ? 'Create account' : 'Sign in' }}
        <span aria-hidden="true">→</span>
      </button>
      <div class="text-center">
        <span class="mi-tint">{{ signup ? 'Already have an account?' : 'New to Miracker?' }}</span>
        <button v-if="popup" type="button" class="link" @click="changeMode">
          {{ signup ? 'Sign in' : 'Create account' }}
        </button>
        <a v-else class="link" :href="signup ? '/#login' : '/#signup'">{{
          signup ? 'Sign in' : 'Create account'
        }}</a>
      </div>
      <small v-if="!clientId && dev" class="text-center mi-tint"
        >Local preview · Google sign-in needs a client ID.</small
      >
    </form>
  </main>
</template>
