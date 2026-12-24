<script setup lang="ts">
import { formatTimer } from '#shared/daily'
const props = defineProps<{
  scope: string
  day: string
  minutes: number
  save: (seconds: number) => Promise<boolean>
  pending: boolean
  error: string
}>()
const active = defineModel<boolean>({ required: true })
const open = ref(false)
const key = 'miracker:walk:' + props.scope
const now = ref(Date.now())
const start = ref(0),
  bank = ref(0),
  goal = ref(props.minutes * 60)
const elapsed = computed(() =>
  Math.min(
    goal.value,
    Math.floor((bank.value + (start.value ? Math.max(0, now.value - start.value) : 0)) / 1000),
  ),
)
const left = computed(() => goal.value - elapsed.value)
const running = computed(() => !!start.value && left.value > 0)
function persist() {
  active.value = !!(bank.value || start.value)
  if (active.value)
    localStorage.setItem(
      key,
      JSON.stringify({ day: props.day, start: start.value, bank: bank.value, goal: goal.value }),
    )
  else localStorage.removeItem(key)
}
function reset() {
  start.value = bank.value = 0
  goal.value = props.minutes * 60
  persist()
}
function toggle() {
  now.value = Date.now()
  if (start.value) {
    bank.value += Math.max(0, now.value - start.value)
    start.value = 0
  } else start.value = now.value
  persist()
}
function restore() {
  const raw = localStorage.getItem(key)
  now.value = Date.now()
  if (!raw) {
    start.value = bank.value = 0
    active.value = false
    return
  }
  try {
    const data = JSON.parse(raw)
    if (
      data.day !== props.day ||
      ![data.bank, data.start, data.goal].every((n) => Number.isFinite(n) && n >= 0) ||
      data.goal < 120 ||
      data.goal > 10800
    ) {
      reset()
      return
    }
    bank.value = data.bank
    start.value = data.start
    goal.value = data.goal
    active.value = true
  } catch {
    reset()
  }
}
function sync(e: StorageEvent) {
  if (e.key === key) restore()
}
async function save() {
  if (running.value) toggle()
  if (await props.save(elapsed.value)) {
    reset()
    open.value = false
  }
}
let timer: ReturnType<typeof setInterval>
onMounted(() => {
  restore()
  timer = setInterval(() => {
    if (start.value && left.value) now.value = Date.now()
  }, 250)
  window.addEventListener('storage', sync)
})
onUnmounted(() => {
  clearInterval(timer)
  window.removeEventListener('storage', sync)
  active.value = false
})
</script>
<template>
  <button class="tool-button" aria-label="Evening walk timer" @click="open = true">
    <svg
      aria-hidden="true"
      width="16"
      height="18"
      viewBox="0 0 18 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
    >
      <circle cx="9" cy="11.5" r="7" />
      <path d="M7 1h4M9 1v3M9 7v5l3 1M14 6l2-2" />
    </svg>
    {{ active ? (left ? formatTimer(left) : 'Finish') : minutes + ' min' }}
  </button>
  <SheetDialog v-if="open" title="Evening walk" :busy="pending" @close="open = false">
    <div class="timer-face">
      <div class="mi-uppercase">
        {{ !left ? 'Goal reached' : running ? 'Walking' : active ? 'Paused' : 'Ready' }}
      </div>
      <div role="timer">{{ formatTimer(left) }}</div>
      <span>{{ formatTimer(elapsed) }} walked · {{ goal / 60 }} min goal</span>
    </div>
    <p>
      Closing keeps the timer on this browser for today. Save before midnight. Finishing early records the
      time walked.
    </p>
    <div v-if="error" role="alert">{{ error }}</div>
    <div class="actions">
      <button v-if="left" class="mi-cta" :disabled="pending" @click="toggle">
        {{ running ? 'Pause' : active ? 'Resume' : 'Start walk' }}
      </button>
      <button v-if="active" class="outline" :disabled="!elapsed || pending" @click="save">
        Finish &amp; save
      </button>
      <button v-if="active && !running" class="link" :disabled="pending" @click="reset">Reset</button>
    </div>
  </SheetDialog>
</template>
