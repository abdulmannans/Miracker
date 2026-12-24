<script setup lang="ts">
import { type Recorder, type advice } from '#shared/daily'
import type { Account } from '#shared/health'
const props = defineProps<{
  user: Account
  day: string
  record: Recorder
  pending: boolean
  error: string
  tip: NonNullable<ReturnType<typeof advice>>
  request: (url: string, body: Record<string, unknown>) => Promise<boolean>
}>()
const emit = defineEmits<{ count: []; adjust: [] }>()
const open = ref(false)
const proposed = ref(props.user.profile!.target)
async function save() {
  const kind = props.tip.kind
  if (
    await props.request('/api/goal', {
      confirmed: true,
      previous: props.user.profile!.target,
      target: proposed.value,
    })
  ) {
    open.value = false
    await props.record('dismiss', kind)
  }
}
function reviewGoal() {
  proposed.value = props.tip.target ?? props.user.profile!.target
  open.value = true
}
</script>
<template>
  <aside class="suggestion">
    <div class="mi-line">
      <b>{{ tip.title }}</b><button
        class="small-action link"
        :disabled="pending"
        @click="record('dismiss', tip.kind)"
      >
        Dismiss
      </button>
    </div>
    <p>{{ tip.why }} {{ tip.action }}</p>
    <div class="actions">
      <button v-if="tip.kind === 'smoke'" class="link" @click="emit('count')">
        Review count &amp; trigger
      </button>
      <template v-else>
        <button class="link" :disabled="pending" @click="record('dismiss', tip.kind)">Keep goal</button>
        <button class="link" @click="reviewGoal">Review goal</button>
      </template>
      <button class="link" @click="emit('adjust')">Adjust routine</button>
    </div>
    <SheetDialog v-if="open" title="Review walking goal" :busy="pending" @close="open = false">
      <form class="stack" @submit.prevent="save">
        <p>{{ tip.why }} {{ tip.action }} Your current goal is {{ user.profile!.target }} minutes.</p>
        <label
          >Walking minutes per week<input
            v-model.number="proposed"
            type="number"
            required
            min="1"
            max="10080"
        /></label>
        <div v-if="error" role="alert">{{ error }}</div>
        <button class="mi-cta" :disabled="pending">Accept goal</button>
      </form>
    </SheetDialog>
  </aside>
</template>
