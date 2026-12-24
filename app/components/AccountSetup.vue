<script setup lang="ts">
import { defaultRoutine, goals, routines, weekdays, type Account, type Profile } from '#shared/health'
import { blankAlerts, quietAt, scheduleIssue, type Medicine, type Alerts } from '#shared/routine'
import { defaults } from '#shared/preferences'
const props = defineProps<{ user: Account; section?: string }>()
const prefs = ref({ ...defaults(), ...props.user.profile?.prefs })
const measurements = reactive({ height: '', weight: '' })
const emit = defineEmits<{ done: []; cancel: [] }>()
const existing = props.user.profile
const meds = ref<Medicine[]>(JSON.parse(JSON.stringify(existing?.medicines ?? [])))
const alerts = ref<Alerts>(JSON.parse(JSON.stringify(existing?.alerts ?? blankAlerts())))
const strength = ref([...(existing?.strengthDays ?? [])])
const reviewing = ref(false)
// Keep saved recipe settings editable while a user's meal schedule is paused.
watch(
  () => prefs.value.meals,
  (on) => {
    if (on && !profile.tracks.some((t) => ['Breakfast', 'Lunch', 'Dinner'].includes(t))) {
      profile.tracks.push('Breakfast', 'Lunch', 'Dinner')
      customized.value = true
    }
  },
)
const zone = existing?.zone || Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = [...new Set([zone, 'UTC', ...Intl.supportedValuesOf('timeZone')])]
const profile = reactive<Profile>({
  goal: existing?.goal || goals[0]!,
  tracks: existing ? [...existing.tracks] : [...defaultRoutine],
  target: existing?.target ?? 120,
  eveningMinutes: existing?.eveningMinutes ?? 15,
  eveningDays: existing?.eveningDays ? [...existing.eveningDays] : [...weekdays],
  zone,
})
// Presets only affect new routines until the user starts customizing.
const customized = ref(!!existing)
watch(
  () => profile.goal,
  (goal) => {
    if (customized.value) return
    const presets: Record<string, string[]> = {
      'Move more': ['Morning walk', 'Hydration', 'Evening walk'],
      'Improve sleep': ['Dinner', 'Evening walk', 'Wind down'],
      'Track my health': ['Breakfast', 'Hydration', 'Dinner', 'Wind down'],
    }
    profile.tracks = presets[goal] ?? [...defaultRoutine]
  },
)
onMounted(() => {
  if (props.section)
    nextTick(() => document.querySelector('.extras details[open]')?.scrollIntoView({ block: 'start' }))
})
const pending = ref(false)
const error = ref('')
const plan = computed<Profile>(() => ({
  ...profile,
  tracks: routines.filter((t) => profile.tracks.includes(t)),
  prefs: prefs.value,
  medicines: meds.value,
  alerts: alerts.value,
  eveningDays: profile.tracks.includes('Evening walk') ? profile.eveningDays : undefined,
  eveningMinutes: profile.tracks.includes('Evening walk') ? profile.eveningMinutes : undefined,
  strengthDays: profile.tracks.includes('Strength training') ? strength.value : undefined,
}))
function review() {
  error.value = scheduleIssue(plan.value)
  if (prefs.value.meals && !profile.tracks.some((t) => ['Breakfast', 'Lunch', 'Dinner'].includes(t)))
    error.value = 'Choose at least one meal in your daily checklist to see recipes.'
  if (!error.value) reviewing.value = true
}
async function save() {
  error.value = ''
  pending.value = true
  try {
    await send('/api/profile', {
      ...plan.value,
      measurements: prefs.value.bmi ? measurements : undefined,
      previous: existing,
      confirmed: true,
    })
    emit('done')
  } catch (e) {
    error.value = message(e)
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <main class="narrow">
    <div class="mi-uppercase">{{ existing ? 'Account' : '01 / 02 · Setup' }}</div>
    <h1>{{ existing ? 'Your settings' : 'Set your routine' }}</h1>
    <p class="mi-note">
      {{ existing ? user.email : 'Pick a goal for a suggested checklist, then adjust it anytime.' }}
    </p>
    <form class="stack" @submit.prevent="review">
      <label
        >Primary goal<select v-model="profile.goal">
          <option v-for="g in goals" :key="g">{{ g }}</option>
        </select></label
      >
      <fieldset>
        <legend>Daily checklist</legend>
        <div class="options">
          <label v-for="task in routines" :key="task"
            ><input v-model="profile.tracks" @change="customized = true" type="checkbox" :value="task" />{{
              task === 'Smoke-free' ? 'Cigarette counter' : task
            }}</label
          >
        </div>
      </fieldset>
      <div v-if="profile.tracks.some((task) => task.endsWith('walk'))" class="pair">
        <label
          >Walking minutes per week<input
            v-model.number="profile.target"
            type="number"
            min="1"
            max="10080"
            required
        /></label>
        <label
          >Time zone<select v-model="profile.zone">
            <option v-for="z in zones" :key="z">{{ z }}</option>
          </select></label
        >
      </div>
      <label v-else
        >Time zone<select v-model="profile.zone">
          <option v-for="z in zones" :key="z">{{ z }}</option>
        </select></label
      >
      <fieldset v-if="profile.tracks.includes('Evening walk')">
        <label class="walk-length"
          >Evening walk minutes<input
            type="number"
            v-model.number="profile.eveningMinutes"
            min="2"
            max="180"
            required
        /></label>
        <div class="walk-days" role="group" aria-label="Evening walk days">
          <label v-for="day in weekdays" :key="day">
            <input class="sr-only" type="checkbox" v-model="profile.eveningDays" :value="day" />{{ day }}
          </label>
        </div>
        <p v-if="!profile.eveningDays?.length" class="mi-note">Choose at least one evening.</p>
      </fieldset>
      <fieldset v-if="profile.tracks.includes('Strength training')">
        <legend>Strength days · your own exercises</legend>
        <div class="walk-days">
          <label v-for="day in weekdays" :key="day"
            ><input type="checkbox" class="sr-only" :value="day" v-model="strength" />{{ day }}</label
          >
        </div>
      </fieldset>
      <ScheduleFields :profile="plan" :meds="meds" :alerts="alerts" :section="section ?? ''" />
      <PreferencesPanel
        :tracks="profile.tracks"
        v-model="prefs"
        :entries="user.entries"
        :measurements="measurements"
        :section="section || (existing ? '' : 'food')"
      />
      <DevicePanel v-if="existing" :user="user" />
      <div class="mi-tint">
        <div v-if="!existing">Signed in as {{ user.email }}</div>
        {{ user.local ? 'Saved on this local Miracker server.' : 'Saved to your Miracker account on Turso.' }}
      </div>
      <div v-if="error" role="alert">{{ error }}</div>
      <div class="mi-line">
        <button type="button" v-if="existing" class="link" @click="emit('cancel')">Cancel</button>
        <span v-else class="mi-tint">{{
          profile.tracks.length ? 'Next · Optional CSV import' : 'Choose a daily activity.'
        }}</span>
        <button
          class="mi-cta"
          :disabled="
            !profile.tracks.length ||
            (profile.tracks.includes('Evening walk') && !profile.eveningDays?.length) ||
            pending
          "
        >
          {{ existing ? 'Review changes' : 'Review routine →' }}
        </button>
      </div>
    </form>
    <SheetDialog v-if="reviewing" title="Review routine" :busy="pending" @close="reviewing = false">
      <PlanSummary :previous="existing" :profile="plan" />
      <p v-if="prefs.bmi && (measurements.height || measurements.weight)">
        Save readings {{ measurements.height ? measurements.height + ' cm' : '' }}
        {{ measurements.weight ? measurements.weight + ' kg' : '' }}
      </p>
      <p v-if="alerts.items.some((r) => quietAt(alerts, r.time))">
        Quiet hours will silence one or more reminders.
      </p>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="mi-line">
        <button class="link" :disabled="pending" @click="reviewing = false">Back to edit</button
        ><button class="mi-cta" :disabled="pending" @click="save">
          {{ existing ? 'Approve changes' : 'Approve routine' }}
        </button>
      </div>
    </SheetDialog>
  </main>
</template>
