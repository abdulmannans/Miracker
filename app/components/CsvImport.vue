<script setup lang="ts">
import { parseCSV, metrics, dayIn, type Preview, type Account } from '#shared/health'

const props = defineProps<{ user: Account; first: boolean }>()
const emit = defineEmits<{ close: []; saved: []; busy: [value: boolean] }>()
const rows = shallowRef<Preview[]>([])
const selected = ref<number[]>([])
const file = ref('')
const input = ref<HTMLInputElement>()
const pending = ref(false)
watch(pending, (value) => emit('busy', value))
const dragging = ref(false)
const error = ref('')
const status = ref('')
const confirm = ref('')
const ready = computed(() => rows.value.filter((p) => !p.issue).map((p) => p.line))
const all = computed({
  get: () => !!ready.value.length && selected.value.length === ready.value.length,
  set: (v) => {
    selected.value = v ? [...ready.value] : []
  },
})
function clear() {
  file.value = ''
  error.value = ''
  status.value = ''
  selected.value = []
  rows.value = []
  confirm.value = ''
  if (input.value) input.value.value = ''
}
async function preview(source?: File, example = false) {
  dragging.value = false
  if (pending.value) return
  // Capture the selected File before resetting the picker for a repeat upload.
  clear()
  pending.value = true
  try {
    let text: string
    if (example) {
      text = await $fetch<string>('/miracker-example.csv', { responseType: 'text' })
      file.value = 'Example · fictional data'
    } else {
      if (!source || !source.name.toLowerCase().endsWith('.csv')) throw new Error('Select a .csv file.')
      if (source.size > 1_000_000) throw new Error('Choose a file smaller than 1 MB.')
      text = new TextDecoder('utf-8', { fatal: true }).decode(await source.arrayBuffer())
      file.value = source.name
    }
    rows.value = parseCSV(text, dayIn(props.user.profile!.zone), props.user.entries)
    all.value = true
  } catch (e) {
    error.value = e instanceof TypeError ? 'Save as UTF-8 CSV and try again.' : (e as Error).message
  } finally {
    pending.value = false
  }
}
async function save() {
  if (pending.value) return
  error.value = ''
  pending.value = true
  try {
    const data = rows.value.filter((p) => !p.issue && selected.value.includes(p.line)).map((p) => p.row)
    const { added, skipped } = await send<{ added: number; skipped: number }>('/api/entries', { rows: data })
    const excluded = rows.value.length - data.length + skipped
    clear()
    status.value = added + ' saved' + (excluded ? ' · ' + excluded + ' skipped' : '') + '.'
    emit('saved')
  } catch (e) {
    error.value = message(e)
  } finally {
    pending.value = false
  }
}
async function undo(id: string) {
  if (confirm.value !== id) {
    confirm.value = id
    return
  }
  pending.value = true
  try {
    const { removed } = await send<{ removed: number }>('/api/entries', { undo: id })
    clear()
    status.value = removed + ' removed.'
    emit('saved')
  } catch (e) {
    error.value = message(e)
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <section class="narrow import-screen" :class="{ wide: rows.length }">
    <div class="mi-line">
      <span class="mi-uppercase">{{ first ? '02 / 02 · Optional' : 'Health' }}</span>
      <button v-if="!status && first" class="link" :disabled="pending" @click="emit('close')">
        {{ first ? (user.entries.length ? 'Open dashboard →' : 'Skip for now') : 'Back to Health' }}
      </button>
    </div>
    <h1 v-if="first">{{ rows.length ? 'Review entries' : 'Import health data' }}</h1>
    <div class="mi-tint">{{ user.email }} · {{ user.local ? 'Local storage' : 'Miracker on Turso' }}</div>
    <p v-if="error" role="alert">{{ error }}</p>
    <div v-if="status" class="feedback mi-line" role="status">
      {{ status }}
      <button class="mi-cta" @click="emit('close')">{{ first ? 'Open dashboard' : 'View health' }} →</button>
    </div>
    <template v-if="!rows.length">
      <p class="mi-note">
        Use one row per reading and the units in the template. Enter dates as YYYY-MM-DD. Labs can use YYYY-MM
        when the day is unknown. Leave unused rows blank.
      </p>
      <div class="downloads">
        <a class="link" href="/miracker-template.csv" download>Download template ↓</a>
        <a class="link" href="/miracker-example.csv" download>Example CSV ↓</a>
      </div>
      <input
        ref="input"
        type="file"
        accept=".csv,text/csv"
        aria-label="CSV file"
        hidden
        @change="preview(input?.files?.[0])"
      />
      <button
        class="drop"
        :class="{ dragging }"
        :disabled="pending"
        @click="input?.click()"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="preview($event.dataTransfer?.files[0])"
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          stroke="currentColor"
          fill="none"
          stroke-width="1.4"
          aria-hidden="true"
        >
          <path d="M12 16V2m-6 6 6-6 6 6M3 15v6h18v-6" />
        </svg>
        <strong>Choose a CSV or drop it here</strong
        ><span class="mi-code mi-tint">UTF-8 · 1 MB · 500 rows</span>
      </button>
      <p class="mi-note">
        Preview runs in your browser. Only the rows you confirm are sent to
        {{ user.local ? 'your local server' : 'your account on Turso' }}.
      </p>
      <button class="link" :disabled="pending" @click="preview(undefined, true)">
        Preview fictional example
      </button>
      <section v-if="user.batches.length" class="history">
        <h2>Import history</h2>
        <div v-for="batch in user.batches" :key="batch.id" class="mi-datarow">
          <span
            >{{ batch.count }} {{ batch.count === 1 ? 'entry' : 'entries'
            }}<small>{{ new Date(batch.created).toLocaleString() }}</small></span
          >
          <button v-if="confirm === batch.id" class="link" @click="confirm = ''">Cancel</button>
          <button class="link" :disabled="pending" @click="undo(batch.id)">
            {{ confirm === batch.id ? 'Confirm removal' : 'Undo' }}
          </button>
        </div>
      </section>
    </template>
    <template v-else>
      <p class="mi-note">
        {{ file }} · {{ ready.length }} ready · {{ rows.length - ready.length }} skipped. Existing records
        stay unchanged.
      </p>
      <div class="review">
        <label class="mi-line overview"
          ><span
            ><input v-model="all" type="checkbox" :disabled="!ready.length" /> Select all valid entries</span
          ><span class="mi-code">{{ selected.length }} / {{ rows.length }}</span></label
        >
        <label v-for="{ row, line, issue } in rows" :key="line" class="record" :class="{ skipped: issue }">
          <input
            v-model="selected"
            :aria-label="'Include row ' + line"
            :value="line"
            type="checkbox"
            :disabled="!!issue"
          />
          <span class="mi-code mi-tint">#{{ line }}</span>
          <span
            >{{ row.date }}<small>{{ row.category }}</small></span
          >
          <span
            >{{ Object.hasOwn(metrics, row.metric) ? metrics[row.metric]?.[1] : row.metric
            }}<small>{{ row.context }}</small></span
          >
          <span
            >{{ row.value }} {{ row.unit
            }}<small v-if="row.reference_low || row.reference_high || row.reference_text"
              ><template v-if="row.reference_low || row.reference_high"
                >Ref. {{ row.reference_low || '—' }} – {{ row.reference_high || '—' }}</template
              >
              {{ row.reference_text }}</small
            ></span
          >
          <span v-if="issue" class="issue">{{ issue }}</span>
        </label>
      </div>
      <div class="mi-line mt-5">
        <button class="link" :disabled="pending" @click="clear">Choose another file</button>
        <button class="mi-cta" :disabled="!selected.length || pending" @click="save">
          {{ pending ? 'Saving…' : 'Import ' + selected.length }}
        </button>
      </div>
    </template>
  </section>
</template>
