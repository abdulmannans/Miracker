<script setup lang="ts">
import { dayOffset, validDay, type Account } from '#shared/health'
import { localStamp, doseIssue, medDue, type Medicine, type Dose } from '#shared/routine'
import { valueFor, type Recorder } from '#shared/daily'
const props = defineProps<{
  user: Account
  today: string
  history?: boolean
  pending: boolean
  error: string
  record: Recorder
}>()
const p = computed(() => props.user.profile!)
const selected = ref(props.today)
const day = computed(() => (props.history ? selected.value : props.today))
const due = computed(() =>
  validDay(day.value) && day.value <= props.today
    ? (p.value.medicines?.filter((m) => medDue(m, day.value)) ?? [])
    : [],
)
const historyRows = computed(() =>
  (props.user.logs ?? [])
    .filter((l) => l.kind.startsWith('dose:'))
    .map((l) => ({ ...l, dose: JSON.parse(l.value) as Dose }))
    .sort((a, b) => b.day.localeCompare(a.day)),
)
const current = ref<Medicine>()
const status = ref<Dose['status']>()
const actual = ref(''),
  issue = ref('')
const confirmedLate = ref(false)
const existed = ref<string | null>(null)
const saved = (m: Medicine) => valueFor(props.user, day.value, 'dose:' + m.id)
const logged = (m: Medicine): Dose | undefined => (saved(m) ? JSON.parse(saved(m)!) : undefined)
function edit(m: Medicine) {
  const log = logged(m)
  existed.value = saved(m) ?? null
  status.value = log?.status
  actual.value = log?.actual || (day.value === props.today ? localStamp(p.value.zone) : '')
  confirmedLate.value = false
  issue.value = ''
  current.value = m
}
async function save(clear = false) {
  const m = current.value!
  const kind = 'dose:' + m.id
  if ((saved(m) ?? null) !== existed.value) {
    issue.value = 'This record changed. Reopen it before saving.'
    return
  }
  const old = logged(m)
  const data = clear
    ? ''
    : JSON.stringify({
        name: old?.name ?? m.name,
        dose: old?.dose ?? m.dose,
        scheduled: old?.scheduled ?? m.time,
        zone: old?.zone ?? p.value.zone,
        status: status.value,
        actual: status.value === 'Taken' ? actual.value : '',
      })
  issue.value = doseIssue(p.value, day.value, kind, data)
  if (issue.value) return
  if (!clear && status.value === 'Taken' && actual.value.slice(0, 10) !== day.value && !confirmedLate.value) {
    issue.value = 'Confirm the scheduled date for this late entry.'
    return
  }
  if (await props.record(kind, data, day.value)) current.value = undefined
}
watch(day, () => (current.value = undefined))
</script>
<template>
  <section
    v-if="history ? !!p.medicines?.length || !!historyRows.length : !!due.length"
    :class="history ? 'report medication' : 'medication practices'"
  >
    <div class="mi-line">
      <h2>{{ history ? 'Medication history' : 'Medication' }}</h2>
      <input v-if="history" v-model="selected" aria-label="Scheduled dose date" type="date" :max="today" />
      <span v-else class="mi-code mi-count"
        >{{ due.filter((m) => logged(m)?.status === 'Taken').length }} / {{ due.length }} taken</span
      >
    </div>
    <p v-if="!due.length" class="mi-note">No active slots for this date.</p>
    <button v-for="m in due" :key="m.id" class="mi-datarow dose-row" @click="edit(m)">
      <span
        ><b>{{ logged(m)?.name ?? m.name }}</b
        ><small>{{ logged(m)?.dose ?? m.dose }} · {{ logged(m)?.scheduled ?? m.time }}</small></span
      >
      <span
        >{{ logged(m)?.status ?? 'Log dose' }} ↗<small v-if="logged(m)?.actual"
          >{{ logged(m)!.actual.slice(11) }}{{ logged(m)!.actual.slice(0, 10) !== day ? ' +1d' : '' }}</small
        ></span
      >
    </button>
    <details v-if="history && historyRows.length">
      <summary>All recorded doses · {{ historyRows.length }}</summary>
      <div v-for="l in historyRows" :key="l.day + l.kind" class="mi-datarow dose-row">
        <span
          >{{ l.dose.name }} · {{ l.dose.dose
          }}<small>Scheduled {{ l.day }} · {{ l.dose.scheduled }}</small></span
        ><span
          >{{ l.dose.status }}<small>{{ l.dose.actual.replace('T', ' ') }} {{ l.dose.zone }}</small></span
        >
      </div>
    </details>
    <SheetDialog v-if="current" title="Dose record" :busy="pending" @close="current = undefined">
      <form class="stack" @submit.prevent="save()">
        <div class="review-box">
          <b>{{ logged(current)?.name ?? current.name }} · {{ logged(current)?.dose ?? current.dose }}</b
          ><small
            >Scheduled {{ day }} at {{ logged(current)?.scheduled ?? current.time }} · {{ p.zone }}</small
          >
        </div>
        <label
          >Status<select required v-model="status">
            <option disabled :value="undefined">Choose status</option>
            <option>Taken</option>
            <option>Missed</option>
          </select></label
        >
        <template v-if="status === 'Taken'">
          <label
            >Actually taken<input
              v-model="actual"
              :min="day + 'T00:00'"
              :max="localStamp(p.zone)"
              type="datetime-local"
              required
          /></label>
          <label v-if="actual.slice(0, 10) === dayOffset(day, 1)" class="choice"
            ><input v-model="confirmedLate" type="checkbox" required />Link this after-midnight entry to
            {{ day }}.</label
          >
        </template>
        <small
          >Record what happened. This log cannot advise you about a missed dose. Follow the prescription and
          ask your pharmacist if unsure.</small
        >
        <p v-if="error || issue" role="alert">{{ issue || error }}</p>
        <div class="mi-line">
          <button type="button" v-if="saved(current)" class="link" :disabled="pending" @click="save(true)">
            Clear record</button
          ><button class="mi-cta" :disabled="pending || !status">
            {{ saved(current) ? 'Update record' : 'Save record' }}
          </button>
        </div>
      </form>
    </SheetDialog>
  </section>
</template>
