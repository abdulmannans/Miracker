import { dayOffset, type Account, type Checkin } from './health.ts'

export const minutes: Record<string, number> = { 'Morning walk': 10, 'Evening walk': 15 }
export const targetFor = (task: string) => (task === 'Hydration' ? 8 : 1)
// Evening walk check-ins store the minutes planned on that day. The original
// one-tap format stored 1 for a completed 15-minute walk.
export const completed = (c: Checkin) =>
  c.task === 'Evening walk' ? c.amount > 0 : c.amount === targetFor(c.task)
export function walkMinutes(c: Checkin, user?: Account) {
  if (c.task === 'Evening walk') {
    const seconds = user?.logs?.find((r) => r.day === c.day && r.kind === 'walk-seconds')
    if (seconds) return Number(seconds.value) / 60
  }
  return c.task === 'Evening walk' && c.amount > 1 ? c.amount : (minutes[c.task] ?? 0)
}

// The daily walking total from a health file takes precedence over a timed checklist.
// Unknown days remain distinct from days with a recorded zero.
export function weekOf(user: Account, today: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = dayOffset(today, i - 6)
    const imported = user.entries.filter((e) => e.date === day && e.metric === 'walk_duration')
    const walked = user.checks.filter((c) => c.day === day && minutes[c.task] && completed(c))
    const value = imported.length
      ? imported.reduce((n, r) => n + Number(r.value), 0)
      : walked.length
        ? walked.reduce((n, c) => n + walkMinutes(c, user), 0)
        : null
    return { day, value, imported: !!imported.length }
  })
}
export function progress(user: Account, today: string) {
  const days = new Set(user.checks.filter((c) => c.amount > 0).map((c) => c.day))
  let streak = 0
  let day = days.has(today) ? today : dayOffset(today, -1)
  while (days.has(day)) {
    streak++
    day = dayOffset(day, -1)
  }
  const finished = user.checks.filter(completed)
  const walks = finished.filter((c) => c.task === 'Evening walk').length
  const xp = finished.length * 10 + Math.floor(walks / 20) * 50
  const evening = user.profile?.tracks.includes('Evening walk')
  const count = evening ? walks : finished.length
  const next = 20 * (1 + Math.floor(count / 20))
  return {
    streak,
    xp,
    level: Math.floor(xp / 100) + 1,
    walks,
    count,
    next,
    label: next + (evening ? ' evening walks' : ' completed tasks'),
    today: finished.filter((c) => c.day === today),
  }
}
