<script setup lang="ts">
import { healthCards } from '#shared/cards'
import { metrics, entry, problem, type Account, niceDate } from '#shared/health'
import { adultBMI, latest } from '#shared/preferences'
const props = defineProps<{ user: Account; today: string }>()
const emit = defineEmits<{ refresh: []; faq: [id: string] }>()
const modal = ref<'add' | 'import' | 'history' | ''>('')
const metric = ref('weight')
const date = ref(props.today),
  value = ref(''),
  context = ref(''),
  error = ref(''),
  status = ref('')
const pending = ref(false)
const spec = computed(() => metrics[metric.value]!)
const importing = ref(false)
const pinKey = 'miracker:pins:' + props.user.scope
const pins = ref<string[]>([])
onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem(pinKey) ?? '[]')
    if (Array.isArray(saved)) pins.value = saved.filter((id) => Object.hasOwn(metrics, id))
  } catch {}
})
function togglePin() {
  const id = metric.value
  pins.value = pins.value.includes(id) ? pins.value.filter((p) => p !== id) : [...pins.value, id]
  localStorage.setItem(pinKey, JSON.stringify(pins.value))
}
const groups = computed(() => healthCards(props.user.entries, pins.value))
const history = computed(() => groups.value.find((g) => g.id === metric.value)?.rows ?? [])
const height = computed(() => latest(props.user.entries, 'height'))
const weight = computed(() => latest(props.user.entries, 'weight'))
const bmi = computed(() =>
  props.user.profile?.prefs?.bmi ? adultBMI(Number(height.value?.value), Number(weight.value?.value)) : null,
)
function when(day: string) {
  return day.length === 7 ? niceDate(day) : niceDate(day) + ' ' + day.slice(0, 4)
}
function open(mode: typeof modal.value, id?: string) {
  if (id) metric.value = id
  value.value = context.value = error.value = status.value = ''
  date.value = props.today
  modal.value = mode
}
async function log() {
  if (pending.value) return
  const row = entry(metric.value, date.value, value.value)
  row.context = context.value
  error.value = problem(row, props.today)
  if (error.value) return
  pending.value = true
  try {
    const result = await send<{ added: number }>('/api/entries', { rows: [row], manual: true })
    if (!result.added) {
      error.value = 'That reading already exists for this date and context.'
      return
    }
    status.value = spec.value[1] + ' saved.'
    modal.value = ''
    emit('refresh')
  } catch (e) {
    error.value = message(e)
  } finally {
    pending.value = false
  }
}
function explain() {
  modal.value = ''
  emit('faq', metric.value)
}
</script>
<template>
  <div class="health-home">
    <div class="health-bar">
      <div class="mi-tint">{{ groups.length }} tracked {{ groups.length === 1 ? 'metric' : 'metrics' }}</div>
      <div class="actions">
        <button class="outline" @click="open('import')">Import CSV ↑</button
        ><button class="mi-cta" @click="open('add', 'weight')">＋ Add reading</button>
      </div>
    </div>
    <div v-if="status" class="feedback" role="status">{{ status }}</div>
    <div v-if="!groups.length" class="blank">
      <h2>No readings yet</h2>
      <p class="mi-note">
        Add your first reading or import a file. You can use your daily routine without health records.
      </p>
    </div>
    <div class="health-grid">
      <button v-if="bmi" class="reading" @click="emit('faq', 'BMI')">
        <span class="mi-line"><span>BMI</span><span class="mi-tint">↗</span></span>
        <span class="mi-n">{{ bmi.value }} <small>kg/m²</small></span>
        <span>{{ bmi.category }} · Adult screening</span>
        <small>{{ height?.value }} cm · {{ weight?.value }} kg</small>
      </button>
      <button v-for="g in groups" :key="g.id" class="reading" @click="open('history', g.id)">
        <span class="mi-line"
          ><span>{{ g.label }}{{ pins.includes(g.id) ? ' · Pinned' : '' }}</span
          ><span class="mi-tint">↗</span></span
        >
        <span class="mi-n"
          >{{ g.last.value }} <small>{{ g.last.unit }}</small></span
        >
        <span>{{ when(g.last.date) }}</span>
        <small v-if="g.previous"
          >Previous {{ g.previous.value }} {{ g.previous.unit }} · {{ when(g.previous.date) }}</small
        >
        <small v-else>First reading</small>
      </button>
    </div>
    <SheetDialog v-if="modal === 'history'" :title="spec[1]" @close="modal = ''">
      <div class="mi-line">
        <button class="link" @click="explain">What does this mean?</button
        ><button class="outline" @click="open('add')">＋ Add reading</button>
      </div>
      <button class="link small-action" @click="togglePin">
        {{ pins.includes(metric) ? 'Unpin card' : 'Pin card on this browser' }}
      </button>
      <MetricStrip :rows="history" />
      <div v-for="(r, index) in history" :key="index" class="mi-datarow log-row">
        <div>
          {{ when(r.date) }}<small>{{ r.context }}</small>
          <small v-if="r.reference_low || r.reference_high || r.reference_text"
            >Report reference
            <template v-if="r.reference_low || r.reference_high"
              >{{ r.reference_low || '—' }} – {{ r.reference_high || '—' }} {{ r.unit }} </template
            >{{ r.reference_text }}</small
          >
        </div>
        <span class="mi-code">{{ r.value }} {{ r.unit }}</span>
      </div>
    </SheetDialog>
    <SheetDialog v-if="modal === 'add'" title="Add reading" :busy="pending" @close="modal = ''">
      <form class="stack" @submit.prevent="log">
        <label
          >Metric<select v-model="metric" @change="value = context = error = ''">
            <option v-for="(m, k) in metrics" :key="k" :value="k">{{ m[1] }}</option>
          </select></label
        >
        <div class="pair">
          <label>Date<input v-model="date" type="date" :max="today" required /></label>
          <label
            >Value {{ spec[2] ? '(' + spec[2] + ')' : ''
            }}<input
              v-model.trim="value"
              :inputmode="spec[0] === 'preference' ? 'text' : 'decimal'"
              maxlength="180"
              required
          /></label>
        </div>
        <label
          >Context <span class="mi-tint">(optional)</span><input v-model.trim="context" maxlength="180"
        /></label>
        <div v-if="error" role="alert">{{ error }}</div>
        <button class="mi-cta" :disabled="pending">Save reading</button>
      </form>
    </SheetDialog>
    <SheetDialog v-if="modal === 'import'" title="Import CSV" :busy="importing" wide @close="modal = ''">
      <CsvImport
        @busy="importing = $event"
        :user="user"
        :first="false"
        @close="modal = ''"
        @saved="emit('refresh')"
      />
    </SheetDialog>
  </div>
</template>
