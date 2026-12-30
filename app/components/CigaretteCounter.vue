<script setup lang="ts">
import { pricesFor, encodeCounts, totalCounts, cost, money, type Counts } from '#shared/tracking'
import { countsFor, smokingCount, triggers, valueFor, type Recorder } from '#shared/daily'
import type { Account } from '#shared/health'
const props = defineProps<{ user: Account; day: string; record: Recorder; pending: boolean; error: string }>()
const open = defineModel<boolean>({ required: true })
const count = computed(() => smokingCount(props.user, props.day))
const trigger = computed(() => valueFor(props.user, props.day, 'trigger') ?? '')
const counts = computed(() => countsFor(props.user, props.day))
const prices = computed(() => pricesFor(props.user, props.day))
const spent = computed(() => cost(counts.value, prices.value))
const edit = ref<Counts>([0, 0, 0])
const pricing = ref(false)
const rates = ref<(number | string)[]>([])
watch(open, () => {
  edit.value = [...counts.value]
})
function priceDialog() {
  rates.value = prices.value.map((x) => (x === null ? '' : x / 100))
  pricing.value = true
}
async function savePrices() {
  const value = rates.value.map((x) => (x === '' ? '-' : Math.round(Number(x) * 100))).join(':')
  if (await props.record('prices', value)) pricing.value = false
}
function change(i: 0 | 1, delta: number) {
  const next: Counts = [...counts.value]
  next[i] += delta
  return save(encodeCounts(next))
}
async function save(value: string) {
  if (await props.record('smoking', value)) open.value = false
}
</script>
<template>
  <div class="smoke-block">
    <div class="mi-line">
      <button class="counter-label" @click="open = true">
        Cigarettes · {{ count ?? '—' }} <span>↗</span>
      </button>
      <button class="link small-action" @click="priceDialog">
        {{ prices.every((x) => x === null) ? 'Set prices' : 'Edit prices' }}
      </button>
    </div>
    <div v-for="i in [0, 1] as const" :key="i" class="mi-line smoke-size">
      <span
        >{{ i === 0 ? 'Small' : 'Large' }}
        <small class="mi-tint">{{ prices[i] == null ? '' : money(prices[i]!) + ' each' }}</small></span
      >
      <div class="stepper">
        <button
          :disabled="pending || !counts[i]"
          :aria-label="'Subtract a ' + (i ? 'large' : 'small') + ' cigarette'"
          @click="change(i, -1)"
        >
          −
        </button>
        <output>{{ counts[i] }}</output>
        <button
          :disabled="pending || (count ?? 0) >= 999"
          :aria-label="'Add a ' + (i ? 'large' : 'small') + ' cigarette'"
          @click="change(i, 1)"
        >
          +
        </button>
      </div>
    </div>
    <div class="mi-line mi-note">
      <span v-if="count === null">No count yet</span>
      <span v-else
        >{{
          count === 0
            ? 'Smoke-free'
            : spent.unknown === count
              ? 'No priced entries'
              : money(spent.amount) + ' spent'
        }}{{ spent.unknown ? ' · ' + spent.unknown + ' unpriced' : '' }}</span
      >
      <button v-if="count === null" class="link small-action" :disabled="pending" @click="save('0')">
        Log zero
      </button>
      <button v-else class="link small-action" @click="open = true">Edit count</button>
    </div>
  </div>
  <SheetDialog v-if="pricing" title="Cigarette prices" :busy="pending" @close="pricing = false">
    <form class="stack" @submit.prevent="savePrices">
      <p>
        Price per cigarette in ₹. Changes apply to all of today and future days. Leave a price blank if
        unknown.
      </p>
      <label v-for="(size, i) in ['Small', 'Large']" :key="size"
        >{{ size }} price (₹)<input
          type="number"
          inputmode="decimal"
          min="0"
          max="999999.99"
          step="0.01"
          v-model.number="rates[i]"
      /></label>
      <div v-if="error" role="alert">{{ error }}</div>
      <button class="mi-cta" :disabled="pending">Save prices</button>
    </form>
  </SheetDialog>
  <SheetDialog v-if="open" title="Cigarettes today" :busy="pending" @close="open = false">
    <form class="stack" @submit.prevent="save(encodeCounts(edit))">
      <CigaretteFields v-model="edit" />
      <label v-if="count"
        >Last trigger (optional)
        <select
          :value="trigger"
          :disabled="pending"
          @change="record('trigger', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">None recorded</option>
          <option v-for="item in triggers" :key="item">{{ item }}</option>
        </select>
        <small>Trigger changes save immediately.</small>
      </label>
      <p>
        Record zero for a smoke-free day. Clearing a count restores any imported value. See Progress to review
        past days.
      </p>
      <div v-if="error" role="alert">{{ error }}</div>
      <div class="mi-line">
        <button
          type="button"
          v-if="valueFor(user, day, 'smoking') !== undefined"
          class="link"
          :disabled="pending"
          @click="save('')"
        >
          Clear count</button
        ><button class="mi-cta" :disabled="pending || totalCounts(edit) > 999">Save count</button>
      </div>
    </form>
  </SheetDialog>
</template>
<style scoped>
.smoke-block {
  border-bottom: var(--thin);
  padding: 6px 0 12px;
}
.smoke-size {
  min-height: 46px;
  font-size: 14px;
}
.smoke-size small {
  margin-left: 6px;
}
</style>
