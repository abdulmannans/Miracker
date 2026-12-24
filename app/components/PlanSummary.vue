<script setup lang="ts">
import { reminderTopics, exerciseSummary } from '#shared/routine'
import type { Profile } from '#shared/health'
const props = defineProps<{ profile: Profile; previous: Profile | null }>()
const days = (v: string[]) => (v.length === 7 ? 'Every day' : v.join(', '))
function describe(p: Profile) {
  const a = p.alerts,
    topics = reminderTopics(p)
  return {
    Goal: p.goal,
    'Time zone': p.zone,
    Checklist: p.tracks.map((t) => (t === 'Smoke-free' ? 'Cigarette counter' : t)).join(', '),
    Exercise: exerciseSummary(p),
    'Weekly walking target': p.tracks.some((t) => t.endsWith('walk')) ? p.target + ' min' : '',
    'Medication schedule':
      p.medicines
        ?.map(
          (m) =>
            m.name +
            ' · ' +
            m.dose +
            ' · ' +
            m.time +
            ' · ' +
            days(m.days) +
            ' · ' +
            m.start +
            (m.end ? ' to ' + m.end : ' onwards'),
        )
        .join('\n') ?? '',
    Reminders:
      a?.items
        .map((r) => {
          const med = p.medicines?.find((m) => 'dose:' + m.id === r.topic)
          const title = med
            ? med.name + (med.time !== r.time ? ' (slot ' + med.time + ')' : '')
            : topics[r.topic]
          return title + ' · ' + r.time + ' · ' + days(r.days)
        })
        .join('\n') ?? '',
    'Quiet hours': a?.items.length && a.quiet ? a.from + ' – ' + a.until : '',
    'Meal suggestions': p.prefs?.meals
      ? [p.prefs.diet, ...p.prefs.cuisines, p.prefs.halal ? 'Halal' : ''].filter(Boolean).join(', ')
      : '',
    Exclusions: [...(p.prefs?.allergies ?? []), p.prefs?.avoid].filter(Boolean).join(', '),
    'Optional practices': [
      p.prefs?.prayers ? 'Namaz' : '',
      p.prefs?.zikr ? 'Zikr' : '',
      p.prefs?.fasting
        ? 'Fasting ' +
          [...p.prefs.fastDays, p.prefs.whiteDays ? 'Hijri 13–15 (' + p.prefs.hijriOffset + ')' : '']
            .filter(Boolean)
            .join(', ')
        : '',
    ]
      .filter(Boolean)
      .join(' · '),
    'Adult BMI': p.prefs?.bmi ? 'Enabled' : '',
    Suggestions: p.prefs?.advice === false ? 'Disabled' : 'Enabled',
  }
}
const changes = computed(() => {
  const current = props.previous ? describe(props.previous) : null
  return Object.entries(describe(props.profile))
    .map(([label, next]) => ({ label, next, before: current?.[label as keyof typeof current] ?? '' }))
    .filter((r) => r.next !== r.before)
})
</script>
<template>
  <div class="plan-summary" tabindex="0" aria-label="Proposed settings">
    <div v-for="c in changes" :key="c.label">
      <b>{{ c.label }}</b><small v-if="previous">{{ c.before || 'Off' }}</small
      ><span>{{ previous ? '→ ' : '' }}{{ c.next || 'Off' }}</span>
    </div>
    <p v-if="!changes.length">Your schedule is unchanged.</p>
  </div>
</template>
