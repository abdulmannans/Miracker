<script setup lang="ts">
import { smokingCount, triggers, valueFor, type Recorder } from '#shared/daily'
import type { Account } from '#shared/health'
const props = defineProps<{ user: Account; day: string; record: Recorder; pending: boolean; error: string }>()
const open = defineModel<boolean>({ required: true })
const count = computed(() => smokingCount(props.user, props.day))
const trigger = computed(() => valueFor(props.user, props.day, 'trigger') ?? '')
const edit = ref(0)
watch(open, () => {
  edit.value = count.value ?? 0
})
async function save(value: string) {
  if (await props.record('smoking', value)) open.value = false
}
</script>
<template>
  <div class="mi-line mi-entry">
    <button class="counter-label" @click="open = true">Cigarettes <span>↗</span></button>
    <div class="stepper">
      <button v-if="count === null" class="link small-action" :disabled="pending" @click="save('0')">
        Log zero
      </button>
      <button
        v-else
        :disabled="pending || !count"
        aria-label="Subtract a cigarette"
        @click="save(String(count - 1))"
      >
        −
      </button>
      <output aria-label="Cigarettes today">{{ count ?? '—' }}</output>
      <button
        :disabled="pending || (count ?? 0) >= 999"
        aria-label="Add a cigarette"
        @click="save(String((count ?? 0) + 1))"
      >
        +
      </button>
    </div>
  </div>
  <SheetDialog v-if="open" title="Cigarettes today" :busy="pending" @close="open = false">
    <form class="stack" @submit.prevent="save(String(edit))">
      <label>Count<input type="number" v-model.number="edit" required min="0" max="999" step="1" /></label>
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
        ><button class="mi-cta" :disabled="pending">Save count</button>
      </div>
    </form>
  </SheetDialog>
</template>
