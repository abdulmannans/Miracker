<script setup lang="ts">
import { dayIn, niceDate, type Account } from '#shared/health'
import type { Recorder } from '#shared/daily'
import { duration, sessions, sleepWeek } from '#shared/tracking'
const props = defineProps<{
  user: Account
  day: string
  record: Recorder
  pending: boolean
  report?: boolean
}>()
const logs = computed(() => sessions(props.user))
const active = computed(() => logs.value.find((l) => !l.end))
const last = computed(() => logs.value.find((l) => l.end))
const week = computed(() => sleepWeek(props.user, props.day))
const average = computed(() => [...week.value.values()].reduce((a, b) => a + b, 0) / week.value.size)
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval>
const refresh = () => (now.value = Date.now())
onMounted(() => {
  if (props.report) return
  timer = setInterval(refresh, 15000)
  document.addEventListener('visibilitychange', refresh)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})
const time = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-IN', {
    timeZone: props.user.profile!.zone,
    hour: 'numeric',
    minute: '2-digit',
  })
function toggle() {
  refresh()
  const s = active.value
  if (!s)
    return props.record('sleep:' + now.value, 'running', dayIn(props.user.profile!.zone, new Date(now.value)))
  if (now.value > s.start && now.value - s.start <= 86400000)
    return props.record(s.kind, String(now.value), s.day)
}
const expired = computed(() => active.value && now.value - active.value.start > 86400000)
</script>
<template>
  <section v-if="report" class="report">
    <div class="mi-line">
      <h2>Sleep</h2>
      <span class="mi-note">Last 7 days</span>
    </div>
    <div class="mi-datarow">
      Average per logged day<span class="mi-code">{{ week.size ? duration(average) : '—' }}</span>
    </div>
    <div v-for="s in logs.filter((l) => l.end && week.has(l.day))" :key="s.kind" class="mi-datarow">
      <span>{{ niceDate(s.day) }} · {{ time(s.start) }} – {{ time(s.end!) }}</span>
      <span class="mi-code">{{ duration(s.end! - s.start) }}</span>
    </div>
    <p class="mi-note">
      Time in bed from your taps, grouped by bedtime date. Multiple sessions add up. Missing days are
      excluded.
    </p>
  </section>
  <div v-else class="mi-entry sleep-row">
    <div class="mi-line">
      <div>
        Sleep
        <div class="mi-note" v-if="active">
          Since {{ time(active.start) }} · {{ duration(now - active.start) }}
        </div>
        <div class="mi-note" v-else-if="last">Last session · {{ duration(last.end! - last.start) }}</div>
        <div class="mi-note" v-else>Track time in bed</div>
      </div>
      <button v-if="!expired" class="tool-button" :disabled="pending" @click="toggle">
        {{ active ? 'I woke up' : 'Going to bed' }}
      </button>
    </div>
    <div v-if="active" class="mi-line mi-note">
      <span>{{ expired ? 'Over 24 hours. Discard to restart.' : 'You can close the app.' }}</span>
      <button class="link small-action" :disabled="pending" @click="record(active.kind, '', active.day)">
        Discard timer
      </button>
    </div>
  </div>
</template>
<style scoped>
.sleep-row {
  padding: 14px 0;
  font-size: 15px;
}
.sleep-row .mi-note {
  margin: 5px 0 0;
}
</style>
