import { dayIn, dayOffset, type Account } from './health.ts'
import { countsFor, mealNames, smokingCount } from './daily.ts'
import { prayers } from './preferences.ts'
import { catalogue } from './recipes.ts'
import { completed, walkMinutes, minutes, progress } from './progress.ts'
import { cost, pricesFor } from './tracking.ts'

export const sections = {
  health: 'Health & labs',
  activity: 'Activity & routine',
  sleep: 'Sleep',
  smoking: 'Cigarettes & spending',
  meals: 'Meals & preferences',
  medication: 'Medication',
  faith: 'Prayer & fasting',
  settings: 'Goals & reminders',
}
export type Section = keyof typeof sections
export const allSections = Object.keys(sections) as Section[]
function group(kind: string): Section {
  if (['smoking', 'prices', 'trigger', 'Smoke-free', 'cigarettes', 'smoke'].includes(kind)) return 'smoking'
  if (kind.startsWith('sleep:') || kind === 'sleep') return 'sleep'
  if (kind.startsWith('dose:')) return 'medication'
  if (prayers.includes(kind) || ['fast', 'zikr'].includes(kind)) return 'faith'
  if (mealNames.includes(kind) || ['diet', 'cuisine'].includes(kind)) return 'meals'
  return 'activity'
}
export function makeReport(user: Account, end: string, days: number, selected: Section[]) {
  const start = days ? dayOffset(end, 1 - days) : null
  const inside = (day: string) => day <= end && (!start || day >= start)
  const has = (s: Section) => selected.includes(s)
  const profile = user.profile!
  const { prefs: p, alerts, medicines, tracks, zone, ...goals } = profile
  const current = {
    ...(has('settings')
      ? {
          ...goals,
          tracks: tracks.filter((t) => has(group(t))),
          reminders: alerts && { ...alerts, items: alerts.items.filter((i) => has(group(i.topic))) },
        }
      : {}),
    ...(has('health') && p ? { bmiEnabled: p.bmi } : {}),
    ...(has('meals') && p
      ? {
          food: {
            enabled: p.meals,
            diet: p.diet,
            cuisines: p.cuisines,
            avoid: p.avoid,
            allergies: p.allergies,
            halal: p.halal,
          },
        }
      : {}),
    ...(has('faith') && p
      ? {
          practice: {
            prayers: p.prayers,
            zikr: p.zikr,
            fasting: p.fasting,
            fastDays: p.fastDays,
            whiteDays: p.whiteDays,
            hijriOffset: p.hijriOffset,
          },
        }
      : {}),
    ...(has('medication') ? { medicines: medicines ?? [] } : {}),
    ...(has('settings') && p ? { adviceEnabled: p.advice } : {}),
  }
  const readings = user.entries
    .filter(
      (r) =>
        inside(r.date) &&
        has(['body', 'lab'].includes(r.category) || r.metric === 'stress' ? 'health' : group(r.metric)),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
  const checkins = user.checks
    .filter((c) => inside(c.day) && has(group(c.task)))
    .map((c) => ({
      ...c,
      completed: completed(c),
      walkMinutes: minutes[c.task] ? walkMinutes(c, user) : undefined,
    }))
  const logs = (user.logs ?? []).filter(
    (l) => inside(l.day) && has(group(l.kind === 'dismiss' ? l.value : l.kind)),
  )
  const dailyLogs = logs.map(({ day, kind, value, updated }) => {
    const row = { day, kind, updatedUTC: new Date(updated).toISOString() }
    if (kind.startsWith('sleep:')) {
      const start = Number(kind.slice(6)),
        wake = value === 'running' ? null : Number(value)
      return {
        ...row,
        kind: 'timeInBed',
        bedtimeUTC: new Date(start).toISOString(),
        wakeUTC: wake ? new Date(wake).toISOString() : null,
        durationSeconds: wake ? (wake - start) / 1000 : null,
      }
    }
    if (kind === 'prices' || kind === 'smoking')
      return { ...row, value: kind === 'prices' ? rates(day) : { count: smokingCount(user, day) } }
    if (kind.startsWith('dose:') || prayers.includes(kind)) return { ...row, value: JSON.parse(value) }
    if (mealNames.includes(kind))
      return { ...row, recipeId: value, dish: catalogue.find((r) => r.id === value)?.name }
    return { ...row, value }
  })
  function rates(day: string) {
    const [small, large] = pricesFor(user, day)
    return { smallINR: small == null ? null : small / 100, largeINR: large == null ? null : large / 100 }
  }
  const smokeDays = new Set([
    ...readings.filter((r) => r.metric === 'cigarettes').map((r) => r.date),
    ...checkins.filter((c) => c.task === 'Smoke-free').map((c) => c.day),
    ...logs.filter((l) => l.kind === 'smoking').map((l) => l.day),
  ])
  const cigarettes = [...smokeDays].sort().map((day) => {
    const counts = countsFor(user, day),
      [small, large, unspecified] = counts
    const { amount, unknown } = cost(counts, pricesFor(user, day))
    return {
      day,
      small,
      large,
      unspecified,
      ...rates(day),
      unpriced: unknown,
      knownSpendINR: unknown && unknown === small + large + unspecified ? null : amount / 100,
    }
  })
  const rank = progress({ ...user, checks: checkins }, end)
  const priced = cigarettes.filter((d) => d.knownSpendINR !== null)
  const finishedSleep = dailyLogs.filter((l) => 'durationSeconds' in l && l.durationSeconds !== null)
  const summary = {
    readings: readings.length,
    completedCheckins: checkins.filter((c) => c.completed).length,
    ...(has('sleep')
      ? {
          completedSleepSessions: finishedSleep.length,
          totalTimeInBedMinutes: finishedSleep.length
            ? Math.round(
                finishedSleep.reduce(
                  (n, l) => n + ('durationSeconds' in l ? (l.durationSeconds ?? 0) : 0),
                  0,
                ) / 60,
              )
            : null,
        }
      : {}),
    ...(has('smoking')
      ? {
          daysLogged: cigarettes.length,
          cigarettes: cigarettes.length
            ? cigarettes.reduce((n, d) => n + d.small + d.large + d.unspecified, 0)
            : null,
          unpriced: cigarettes.reduce((n, d) => n + d.unpriced, 0),
          knownSpendINR: priced.length
            ? Number(priced.reduce((n, d) => n + d.knownSpendINR!, 0).toFixed(2))
            : null,
        }
      : {}),
  }
  const full = allSections.every(has)
  return {
    report: 'Miracker',
    version: 1,
    from: start ?? 'All history',
    through: end,
    timeZone: zone,
    sections: selected.map((s) => sections[s]),
    notes: [
      'Missing records are unknown. Dates are inclusive. Current settings are a snapshot, independent of the date filter.',
      ...(has('smoking')
        ? [
            'Use cigarettes for daily totals. It reconciles imported counts and overrides. Spending excludes unpriced cigarettes.',
          ]
        : []),
      ...(has('sleep')
        ? [
            'Time in bed is grouped by bedtime date. Manual sleep hours are separate. A null wake time means unfinished.',
          ]
        : []),
      ...(has('activity')
        ? ['Use walk_duration readings before check-ins on the same day. Hydration amounts are 250 ml units.']
        : []),
      ...(has('meals') ? ['Recipe selections do not confirm consumption.'] : []),
    ],
    summary,
    current,
    ...(full && !start
      ? { currentProgress: { xp: rank.xp, level: rank.level, streakDays: rank.streak } }
      : {}),
    readings,
    checkins,
    dailyLogs,
    ...(has('smoking') ? { cigarettes } : {}),
    ...(full && !start
      ? {
          imports: user.batches
            .filter((b) => inside(dayIn(zone, new Date(b.created))))
            .map((b) => ({
              createdUTC: new Date(b.created).toISOString(),
              rows: b.count,
            })),
        }
      : {}),
  }
}
export type Report = ReturnType<typeof makeReport>
export function reportText(report: Report) {
  function describe(value: unknown): string {
    if (Array.isArray(value)) return value.map(describe).join(', ') || '—'
    if (value && typeof value === 'object')
      return Object.entries(value)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => k + ' = ' + describe(v))
        .join(' · ')
    return String(value ?? '—')
  }
  return [
    'MIRACKER   /   PERSONAL REPORT',
    report.from + ' — ' + report.through + ' · ' + report.timeZone,
    report.sections.join(' / '),
    '',
    ...report.notes,
    ...Object.entries({
      Summary: report.summary,
      'Current settings': report.current,
      'Progress through end date': report.currentProgress,
      'Health & imported readings': report.readings,
      'Routine check-ins': report.checkins,
      'Daily logs': report.dailyLogs,
      'Cigarette totals': report.cigarettes,
      Imports: report.imports,
    }).flatMap(([name, data]) => {
      if (!data || !Object.keys(data).length) return []
      return [
        '',
        name.toUpperCase(),
        ...(Array.isArray(data)
          ? data.map(describe)
          : Object.entries(data)
              .filter(([, v]) => v !== undefined)
              .map(([k, v]) => k + ' = ' + describe(v))),
      ]
    }),
  ].join('\n')
}
