<script setup lang="ts">
import { smokeStats, smokingCount, valueFor, type Recorder } from '#shared/daily'
import { dayOffset, niceDate, type Account } from '#shared/health'
const props = defineProps<{ user: Account; day: string; record: Recorder; pending: boolean; error: string }>()
const period = ref(7)
const stats = computed(() => smokeStats(props.user, props.day, period.value))
const previous = computed(() => smokeStats(props.user, dayOffset(props.day, -period.value), period.value))
const high = computed(() => Math.max(...stats.value.values.map((n) => n ?? 0), 1))
const date = ref('')
const edit = ref(0)
function view(day: string) {
  date.value = day
  edit.value = smokingCount(props.user, day) ?? 0
}
async function save(value: string) {
  if (await props.record('smoking', value, date.value)) date.value = ''
}
</script>
<template>
  <section class="report">
    <div class="mi-line">
      <h2>Cigarettes</h2>
      <div class="actions">
        <button
          v-for="p in [7, 30]"
          :key="p"
          class="tool-button"
          :aria-pressed="period === p"
          @click="period = p"
        >
          {{ p }} days
        </button>
      </div>
    </div>
    <div class="bars" aria-label="Counts by day">
      <button
        v-for="(v, i) in stats.values"
        :key="i"
        :aria-label="niceDate(dayOffset(day, i + 1 - period)) + ', ' + (v ?? 'unlogged')"
        @click="view(dayOffset(day, i + 1 - period))"
      >
        <span v-if="period === 7">{{ v ?? '—' }}</span>
        <i :style="{ height: v === null ? '0' : 2 + (v / high) * 62 + 'px' }" />
        <span v-if="period === 7">{{ niceDate(dayOffset(day, i + 1 - period)) }}</span>
      </button>
    </div>
    <div class="mi-line mi-note">
      <span>{{ niceDate(dayOffset(day, 1 - period)) }} – {{ niceDate(day) }}</span
      ><button class="link" @click="view(day)">Edit a day</button>
    </div>
    <div class="mi-datarow">
      Total · {{ stats.days }} of {{ period }} days logged<span class="mi-code">{{
        stats.days ? stats.sum : '—'
      }}</span>
    </div>
    <div class="mi-datarow">
      Smoke-free days<span class="mi-code">{{ stats.days ? stats.zero : '—' }}</span>
    </div>
    <div class="mi-datarow">
      Daily average on logged days<span class="mi-code">{{ stats.average?.toFixed(1) ?? '—' }}</span>
    </div>
    <p class="mi-note">
      Includes today so far. Previous {{ period }} days averaged {{ previous.average?.toFixed(1) ?? '—' }} ({{
        previous.days
      }}
      logged). Choose a bar to correct a day. Missing entries stay blank.
    </p>
    <SheetDialog v-if="date" title="Daily count" :busy="pending" @close="date = ''">
      <form class="stack" @submit.prevent="save(String(edit))">
        <label
          >Day<input
            type="date"
            :value="date"
            required
            :max="day"
            @change="view(($event.target as HTMLInputElement).value)"
        /></label>
        <label
          >Cigarettes<input v-model.number="edit" type="number" min="0" max="999" required step="1"
        /></label>
        <span class="mi-tint"
          >Saved count {{ smokingCount(user, date) ?? '—' }} · Trigger
          {{ valueFor(user, date, 'trigger') ?? '—' }}</span
        >
        <div v-if="error" role="alert">{{ error }}</div>
        <div class="mi-line">
          <button
            v-if="valueFor(user, date, 'smoking') !== undefined"
            type="button"
            class="link"
            :disabled="pending"
            @click="save('')"
          >
            Clear count</button
          ><button class="mi-cta" :disabled="pending">Save count</button>
        </div>
      </form>
    </SheetDialog>
  </section>
</template>
