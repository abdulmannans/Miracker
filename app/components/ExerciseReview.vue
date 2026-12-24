<script setup lang="ts">
import { weekdays, niceDate, type Account } from '#shared/health'
import { readiness, exerciseSummary, approvedPlan, type Choice } from '#shared/routine'
const props = defineProps<{
  user: Account
  day: string
  compact?: boolean
  pending: boolean
  error: string
  request: (url: string, body: Record<string, unknown>) => Promise<boolean>
}>()
const p = computed(() => props.user.profile!)
const report = computed(() => readiness(props.user, props.day))
const open = ref(false)
const choice = ref<Choice>({ action: 'hold' })
const proposal = computed(() => approvedPlan(props.user, props.day, choice.value))
function review() {
  choice.value = {
    action: report.value.canStrength ? 'strength' : 'walk',
    minutes: Math.min(180, (p.value.eveningMinutes ?? 15) + 2),
    weekday: weekdays.find((d) => !p.value.strengthDays?.includes(d)),
  }
  open.value = true
}
async function decide() {
  if (!proposal.value) return
  if (
    await props.request('/api/exercise', {
      day: props.day,
      choice: choice.value,
      previous: p.value,
      confirmed: true,
    })
  )
    open.value = false
}
</script>
<template>
  <section
    v-if="report.exercises.length && p.prefs?.advice !== false && (!compact || report.ready)"
    :class="compact ? 'suggestion' : 'report training'"
  >
    <div class="mi-line">
      <b v-if="compact">Ready for a change?</b>
      <h2 v-else>Exercise consistency</h2>
      <button v-if="report.ready" class="tool-button" @click="review">Review options</button>
    </div>
    <p class="mi-note" v-if="compact">
      You completed at least 80% of scheduled sessions in each of the last two weeks. Keep your plan or review
      a small change.
    </p>
    <template v-else>
      <div class="two-weeks">
        <div v-for="w in report.windows" :key="w.start">
          <div class="mi-line">
            <span>Week of {{ niceDate(w.start) }}</span
            ><b>{{ w.done }} / {{ w.planned }}</b>
          </div>
          <div class="mi-rankbar"><i :style="{ width: (100 * w.done) / (w.planned || 1) + '%' }" /></div>
          <small v-for="part in w.perTask" :key="part.task"
            >{{ part.task }} · {{ part.done }} / {{ part.planned }}</small
          >
          <small>{{ w.logged - w.done }} short · {{ w.planned - w.logged }} unlogged</small>
        </div>
      </div>
      <p class="mi-note">
        Two complete seven-day periods, ending yesterday. Reach 80% of each activity’s planned sessions in
        both weeks for a review. Rest days are excluded. A short timer still adds walking minutes.
      </p>
      <p v-if="report.next > day" class="mi-note">Next review from {{ niceDate(report.next) }}.</p>
      <p v-else-if="!report.ready" class="mi-note">Keep your current routine. No increase is suggested.</p>
      <details v-if="report.decisions.length">
        <summary>Review history</summary>
        <p v-for="l in report.decisions" :key="l.day">
          {{ l.day }} ·
          {{
            JSON.parse(l.value).action === 'hold'
              ? 'Kept current routine'
              : JSON.parse(l.value).before + ' → ' + JSON.parse(l.value).after
          }}
        </p>
      </details>
    </template>
    <SheetDialog v-if="open" title="Review your routine" :busy="pending" @close="open = false">
      <form class="stack" @submit.prevent="decide">
        <div>
          Scheduled sessions completed
          <b v-for="w in report.windows" :key="w.start"> · {{ w.done }} / {{ w.planned }}</b>
        </div>
        <label
          >Next step<select v-model="choice.action">
            <option v-if="report.canStrength" value="strength">Add one weekly strength session</option>
            <option v-if="report.canWalk" value="walk">Extend evening walks</option>
            <option value="hold">Keep the routine for another week</option>
          </select></label
        >
        <label v-if="choice.action === 'strength'"
          >Strength day<select v-model="choice.weekday">
            <option v-for="d in weekdays.filter((d) => !p.strengthDays?.includes(d))" :key="d">
              {{ d }}
            </option>
          </select></label
        >
        <label v-if="choice.action === 'walk'"
          >Minutes per evening<input
            type="number"
            v-model.number="choice.minutes"
            :min="(p.eveningMinutes ?? 15) + 1"
            :max="Math.min(180, (p.eveningMinutes ?? 15) + 2)"
            required
        /></label>
        <div class="review-box">
          <small>Current</small>{{ exerciseSummary(p) }}<small>After approval</small
          >{{ proposal ? exerciseSummary(proposal) : 'Check these values.' }}
        </div>
        <small
          >Choose activities that fit your care plan. Strength sessions use your own exercises. Your weekly
          walking goal stays at {{ p.target }} minutes.</small
        >
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="mi-line">
          <button type="button" class="link" :disabled="pending" @click="open = false">Cancel</button
          ><button class="mi-cta" :disabled="pending || !proposal">
            {{ choice.action === 'hold' ? 'Keep for a week' : 'Approve change' }}
          </button>
        </div>
      </form>
    </SheetDialog>
  </section>
</template>
