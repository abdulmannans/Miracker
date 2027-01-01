<script setup lang="ts">
import { dayIn, niceDate, scheduled, type Account } from '#shared/health'
import { completed, minutes, progress, targetFor, walkMinutes, weekOf } from '#shared/progress'
import { checkBody } from '#shared/offline'
import { readiness } from '#shared/routine'
import { advice, formatTimer, valueFor, mealNames } from '#shared/daily'
const props = defineProps<{ user: Account; reload: () => Promise<void> }>()
const page = defineModel<string>({ required: true })
const emit = defineEmits<{ configure: [section: string] }>()
const timing = ref(false)
const smokeEditor = ref(false)
const tip = computed(() => {
  const t = advice(props.user, today.value)
  return t?.kind !== 'smoke' && readiness(props.user, today.value).ready ? null : t
})
const profile = computed(() => props.user.profile!)
const today = ref(dayIn(profile.value.zone))
let clock: ReturnType<typeof setInterval>
onMounted(() => {
  clock = setInterval(() => {
    today.value = dayIn(profile.value.zone)
  }, 15000)
})
onUnmounted(() => clearInterval(clock))
const selected = ref<number>()
const topic = ref('')
const pending = ref(false)
const error = ref('')
const water = ref(false)
const rank = computed(() => progress(props.user, today.value))
const walking = computed(() => profile.value.tracks.some((task) => task.endsWith('walk')))
const week = computed(() => weekOf(props.user, today.value))
const picked = computed(() => (selected.value == null ? undefined : week.value[selected.value]))
const total = computed(() =>
  week.value.some((w) => w.value !== null) ? week.value.reduce((n, w) => n + (w.value ?? 0), 0) : null,
)
const amount = computed(() => (picked.value ? picked.value.value : total.value))
const tasks = computed(() =>
  profile.value.tracks
    .filter((task) => scheduled(profile.value, task, today.value))
    .map((task) => {
      const logged = props.user.checks.find((c) => c.day === today.value && c.task === task)
      const duration = logged
        ? walkMinutes(logged, props.user)
        : task === 'Evening walk'
          ? (profile.value.eveningMinutes ?? 15)
          : minutes[task]
      return { task, value: logged?.amount ?? 0, done: !!logged && completed(logged), duration }
    }),
)
function explain(id: string) {
  topic.value = id
  page.value = 'FAQ'
}
watch(page, (next) => {
  if (next !== 'FAQ') topic.value = ''
})
function weekday(day: string) {
  return new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
}
async function request(url: string, body: Record<string, unknown>) {
  if (pending.value) return false
  pending.value = true
  error.value = ''
  try {
    await send(url, body)
    await props.reload()
    return true
  } catch (e) {
    error.value = message(e)
    await props.reload()
    return false
  } finally {
    pending.value = false
  }
}
function check(task: string, amount: number, elapsed?: number) {
  return request('/api/check', checkBody(props.user, task, today.value, amount, elapsed))
}
function record(kind: string, value: string, day = today.value) {
  return request('/api/daily', { day, kind, value, previous: valueFor(props.user, day, kind) ?? null })
}
watch(today, () => {
  smokeEditor.value = false
  selected.value = undefined
  timing.value = false
})
</script>
<template>
  <main class="mi-sheet">
    <div class="mi-title">
      <div class="mi-titlename">
        <h1>{{ page }}</h1>
        <span class="mi-date">{{
          page === 'Today'
            ? niceDate(today, true)
            : page === 'Health'
              ? 'Latest readings'
              : page === 'FAQ'
                ? 'Help and definitions'
                : profile.goal
        }}</span>
      </div>
      <button
        v-if="page === 'Today' || page === 'Progress'"
        class="mi-player"
        :aria-label="`Level ${rank.level}, ${rank.xp % 100} of 100 XP, ${rank.streak}-day streak. View progress`"
        @click="page = 'Progress'"
      >
        <span class="mi-streak">
          <svg
            aria-hidden="true"
            width="18"
            height="21"
            viewBox="0 0 20 22"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linejoin="round"
          >
            <path
              d="M10 1c.7 5-6 7-4 11-2.3-1-2.8-4-2.8-4C-4 24 23 25 17 9c-.5 2-1.5 2.5-1.5 2.5C16 7 14 4 10 1Z"
            />
            <path d="M10 12q-5 6 0 8 5-2 0-8Z" />
          </svg>
          {{ rank.streak }}-day streak
        </span>
        <span class="mi-points">
          <span class="mi-line"
            ><b>Level {{ rank.level }}</b
            ><span class="mi-code">{{ rank.xp % 100 }} / 100 XP</span></span
          >
          <span class="mi-notch"><i :style="{ '--pc': (rank.xp % 100) + '%' }" /></span>
        </span>
      </button>
    </div>
    <NotificationPrompt
      v-if="page === 'Today' && user.scope"
      :scope="user.scope"
      @schedule="emit('configure', 'alerts')"
    />
    <div v-if="page === 'Today'" class="mi-content" :class="{ 'routine-only': !walking }">
      <section class="mi-list" :key="today">
        <div class="mi-titleblock mi-line">
          <h2>Daily routine</h2>
          <div class="actions">
            <button class="link small-action" @click="emit('configure', '')">Customize</button
            ><span class="mi-code mi-count"
              >{{ tasks.filter((t) => t.done).length }} / {{ tasks.length }}</span
            >
          </div>
        </div>
        <div v-if="error" role="alert">{{ error }}</div>
        <p v-if="!tasks.length" class="mi-note">No tasks planned today.</p>
        <div class="mi-routine">
          <template v-for="{ task, value, done, duration } in tasks" :key="task">
            <CigaretteCounter
              v-if="task === 'Smoke-free'"
              v-model="smokeEditor"
              :user="user"
              :day="today"
              :record="record"
              :pending="pending"
              :error="error"
            />
            <div v-else class="mi-line mi-entry">
              <button
                class="mi-check"
                :aria-pressed="done"
                :disabled="pending || (task === 'Evening walk' && timing && !done)"
                @click="check(task, done ? 0 : targetFor(task))"
              >
                <span class="mi-ball"
                  ><svg
                    aria-hidden="true"
                    width="13"
                    height="13"
                    viewBox="0 0 14 14"
                    stroke="currentColor"
                    stroke-width="1.8"
                    fill="none"
                  >
                    <path d="m2 7 3 3 7-7" /></svg
                ></span>
                <span class="mi-task">{{ task }}</span>
              </button>
              <WalkTimer
                v-if="task === 'Evening walk' && !done"
                v-model="timing"
                :scope="user.scope!"
                :day="today"
                :minutes="duration!"
                :pending="pending"
                :error="error"
                :save="(seconds) => check('Evening walk', 1, seconds)"
              />
              <span v-else-if="duration" class="mi-code mi-value">{{
                Number.isInteger(duration) ? duration + ' min' : formatTimer(Math.round(duration * 60))
              }}</span>
              <MealRecipe
                v-if="profile.prefs?.meals && mealNames.includes(task)"
                :user="user"
                :meal="task"
                :day="today"
                :record="record"
                :pending="pending"
                :error="error"
                @edit="emit('configure', 'food')"
              />
              <button
                v-if="task === 'Hydration'"
                class="mi-amount"
                :aria-expanded="water"
                @click="water = !water"
              >
                {{ value / 4 }} / 2 L <span>{{ water ? '−' : '+' }}</span>
              </button>
            </div>
            <div v-if="task === 'Hydration' && water" class="mi-liq">
              <button :disabled="pending || !value" @click="check(task, value - 1)">− 250 ml</button>
              <button :disabled="pending || done" @click="check(task, value + 1)">+ 250 ml</button>
            </div>
          </template>
          <SleepTracker :user="user" :day="today" :record="record" :pending="pending" />
        </div>
        <MedicationLog :user="user" :today="today" :record="record" :pending="pending" :error="error" />
        <FaithPanel
          v-if="profile.prefs && (profile.prefs.prayers || profile.prefs.zikr || profile.prefs.fasting)"
          :user="user"
          :day="today"
          :record="record"
          :pending="pending"
          :error="error"
        />
        <button v-if="!profile.prefs" class="link setup-link" @click="emit('configure', 'food')">
          Set up meals, allergies &amp; optional practices →
        </button>
      </section>
      <section v-if="walking" class="mi-walking">
        <div class="mi-titleblock mi-line">
          <h2 class="mi-walktitle">Walking</h2>
          <span class="mi-period mi-code">Last 7 days</span>
        </div>
        <div class="mi-walkread" aria-live="polite">
          <b>{{ amount === null ? '—' : Number(amount.toFixed(2)) }}</b><span>{{
            picked ? 'min' : '/ ' + profile.target + ' min'
          }}</span>
          <button
            v-if="picked"
            class="mi-code"
            aria-label="Return to weekly total"
            @click="selected = undefined"
          >
            {{ niceDate(picked.day) }} ×
          </button>
          <span v-else class="mi-code mi-span">{{ niceDate(week[0]!.day) }} – {{ niceDate(today) }}</span>
        </div>
        <div class="mi-week" role="group" aria-label="Walking minutes in the last seven days">
          <ThreadChart :values="week.map((w) => w.value)" :selected="selected" />
          <button
            v-for="(w, i) in week"
            :key="w.day"
            class="mi-day"
            :aria-pressed="selected === i"
            :aria-label="
              niceDate(w.day) +
              ', ' +
              (w.value === null ? 'no record' : Number(w.value.toFixed(2)) + ' minutes')
            "
            @click="selected = selected === i ? undefined : i"
          >
            {{ weekday(w.day) }}
          </button>
        </div>
        <p v-if="picked?.imported" class="mi-note">
          Logged minutes replace checklist estimates for this day.
        </p>
      </section>
      <div class="mi-award">
        <ExerciseReview
          v-if="!tip"
          compact
          :user="user"
          :day="today"
          :pending="pending"
          :error="error"
          :request="request"
        />
        <SuggestionCard
          v-if="tip"
          :tip="tip"
          :user="user"
          :day="today"
          :pending="pending"
          :error="error"
          :record="record"
          :request="request"
          @count="smokeEditor = true"
          @adjust="emit('configure', '')"
        />
        <button class="mi-link" @click="page = 'Progress'">
          <WalkSeal />
          <span class="mi-medalcopy"
            ><span class="mi-uppercase">Next milestone</span><b>{{ rank.label }}</b></span
          >
          <span class="mi-code">{{ rank.count }} / {{ rank.next }}</span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="m5 2 6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
    <HealthLog v-else-if="page === 'Health'" :user="user" :today="today" @refresh="reload()" @faq="explain" />
    <HelpGuide v-else-if="page === 'FAQ'" :topic="topic" @back="page = 'Health'" />
    <section v-else class="mi-rewards">
      <ReportExport :user="user" :today="today" />
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="mi-split">
        <section>
          <h2>Next milestone</h2>
          <div class="mi-medalhero">
            <WalkSeal />
            <div>
              <h3>{{ rank.label }}</h3>
              <div class="mi-tint mi-miniitem">{{ rank.next - rank.count }} to go</div>
              <span v-if="profile.tracks.includes('Evening walk')" class="mi-code">+50 XP</span>
            </div>
          </div>
          <div class="mi-rankbar"><i :style="{ width: (rank.count / rank.next) * 100 + '%' }" /></div>
          <div class="mi-br" />
          <h2>All time</h2>
          <div class="mi-datarow">
            Experience <span class="mi-code">{{ rank.xp }} XP</span>
          </div>
          <div class="mi-datarow">
            Evening walks <span class="mi-code">{{ rank.walks }}</span>
          </div>
        </section>
        <section>
          <h2>Level {{ rank.level }}</h2>
          <div class="mi-datarow">
            To level {{ rank.level + 1 }} <span class="mi-code">{{ 100 - (rank.xp % 100) }} XP</span>
          </div>
          <div class="mi-datarow">
            Days in a row with a check-in <span class="mi-code">{{ rank.streak }}</span>
          </div>
          <div class="mi-br" />
          <h2>Today's XP</h2>
          <div v-for="c in rank.today" :key="c.task" class="mi-datarow">
            {{ c.task }} <span class="mi-code">+10 XP</span>
          </div>
          <p class="mi-note">
            Each completed task earns 10 XP once. Every 20 evening walks earn 50 bonus XP. Health readings
            don’t affect your level.
          </p>
        </section>
      </div>
      <ExerciseReview :user="user" :day="today" :pending="pending" :error="error" :request="request" />
      <MedicationLog history :user="user" :today="today" :record="record" :pending="pending" :error="error" />
      <SleepTracker report :user="user" :day="today" :record="record" :pending="pending" />
      <SmokingReport
        v-if="profile.tracks.includes('Smoke-free')"
        :user="user"
        :day="today"
        :record="record"
        :pending="pending"
        :error="error"
      />
      <PracticeHistory
        v-if="profile.prefs && (profile.prefs.prayers || profile.prefs.zikr || profile.prefs.fasting)"
        :user="user"
        :day="today"
        :record="record"
        :pending="pending"
        :error="error"
      />
    </section>
  </main>
</template>
