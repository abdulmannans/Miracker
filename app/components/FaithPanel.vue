<script setup lang="ts">
import { valueFor, type Prayer, type Recorder } from '#shared/daily'
import { prayers, prayerPlaces, prayerStatus, fastStatuses, fastDay } from '#shared/preferences'
import type { Account } from '#shared/health'
const props = defineProps<{ user: Account; day: string; record: Recorder; pending: boolean; error: string }>()
const prefs = computed(() => props.user.profile!.prefs!)
const fast = computed(() => fastDay(props.day, prefs.value))
const selected = ref('')
const entry = ref({ time: '', place: '', status: '', jamaat: '' })
const log = (kind: string) => valueFor(props.user, props.day, kind)
const count = computed(() => Number(log('zikr') ?? 0))
const zikrOpen = ref(false)
const manual = ref(0)
function edit(name: string) {
  const previous = log(name)
  const saved: Prayer | undefined = previous ? JSON.parse(previous) : undefined
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: props.user.profile!.zone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
  entry.value = {
    time: saved?.time ?? time,
    place: saved?.place ?? '',
    status: saved?.status ?? '',
    jamaat: saved ? String(saved.jamaat) : '',
  }
  selected.value = name
}
async function save(clear = false) {
  const data = JSON.stringify({ ...entry.value, jamaat: entry.value.jamaat === 'true' })
  if (await props.record(selected.value, clear ? '' : data, props.day)) selected.value = ''
}
async function setCount(n: string) {
  if (await props.record('zikr', n, props.day)) zikrOpen.value = false
}
function editZikr() {
  manual.value = count.value
  zikrOpen.value = true
}
</script>
<template>
  <div class="practices">
    <template v-if="prefs.prayers">
      <div class="mi-line">
        <h2>Namaz</h2>
        <span class="mi-code mi-count">{{ prayers.filter(log).length }} / 5</span>
      </div>
      <div class="prayer-row">
        <button
          v-for="name in prayers"
          :key="name"
          class="tool-button"
          :aria-pressed="!!log(name)"
          @click="edit(name)"
        >
          {{ name }}
        </button>
      </div>
    </template>
    <div v-if="prefs.zikr" class="mi-line mi-entry">
      <button class="counter-label" @click="editZikr">Zikr <span>↗</span></button>
      <div class="stepper">
        <button
          :disabled="pending || count === 0"
          aria-label="Subtract one zikr"
          @click="setCount(String(count - 1))"
        >
          −
        </button>
        <output>{{ count }}</output>
        <button
          :disabled="pending || count >= 999999"
          aria-label="Add one zikr"
          @click="setCount(String(count + 1))"
        >
          +
        </button>
      </div>
    </div>
    <label v-if="prefs.fasting" class="mi-line fast-row">
      <span
        >Fast {{ fast.planned ? '· Planned' : '' }}<small>{{ fast.label }}</small></span
      >
      <select
        aria-label="Fast status"
        :value="log('fast') ?? ''"
        :disabled="pending"
        @change="record('fast', ($event.target as HTMLSelectElement).value, day)"
      >
        <option value="">Unlogged</option>
        <option v-for="item in fastStatuses" :key="item">{{ item }}</option>
      </select>
    </label>
    <SheetDialog
      v-if="selected"
      :title="selected === 'Dhuhr' ? 'Dhuhr (Zuhr)' : selected"
      :busy="pending"
      @close="selected = ''"
    >
      <form class="stack" @submit.prevent="save()">
        <label>Prayer time · {{ day }}<input type="time" v-model="entry.time" required /></label>
        <label
          >Timing<select v-model="entry.status" required>
            <option value="" disabled>Choose timing</option>
            <option v-for="s in prayerStatus" :key="s">{{ s }}</option>
          </select></label
        >
        <label
          >Location<select v-model="entry.place" required>
            <option value="" disabled>Choose location</option>
            <option v-for="s in prayerPlaces" :key="s">{{ s }}</option>
          </select></label
        >
        <label
          >Congregation<select v-model="entry.jamaat" required>
            <option value="" disabled>Choose one</option>
            <option value="true">With Jamaat</option>
            <option value="false">Alone</option>
          </select></label
        >
        <small>Time in {{ user.profile!.zone }}. Choose the status that applies to you.</small>
        <div v-if="error" role="alert">{{ error }}</div>
        <div class="mi-line">
          <button type="button" v-if="log(selected)" class="link" :disabled="pending" @click="save(true)">
            Clear prayer</button
          ><button class="mi-cta" :disabled="pending">Save prayer</button>
        </div>
      </form>
    </SheetDialog>
    <SheetDialog v-if="zikrOpen" title="Zikr count" :busy="pending" @close="zikrOpen = false">
      <form class="stack" @submit.prevent="setCount(String(manual))">
        <button
          type="button"
          class="zikr-pad"
          :disabled="pending || manual >= 999999"
          @click="manual = Number(manual) + 1"
        >
          <span>{{ manual || 0 }}</span>Tap to count
        </button>
        <small>Tap as often as you like, then save your total.</small>
        <label
          >Repetitions<input type="number" v-model.number="manual" min="0" max="999999" required
        /></label>
        <div v-if="error" role="alert">{{ error }}</div>
        <div class="mi-line">
          <button type="button" class="link" :disabled="pending" @click="manual = 0">Reset count</button
          ><button class="mi-cta" :disabled="pending">Save count</button>
        </div>
      </form>
    </SheetDialog>
  </div>
</template>
