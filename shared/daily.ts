import {
  validCounts,
  validPrices,
  validSleep,
  parseCounts,
  totalCounts,
  cost,
  pricesFor,
  type Counts,
} from './tracking.ts'
import { dayOffset, type Account, type Profile } from './health.ts'
import { prayers, prayerPlaces, prayerStatus, fastStatuses } from './preferences.ts'
import { eligible } from './recipes.ts'
import { readiness } from './routine.ts'
import { weekOf } from './progress.ts'
export type Log = { day: string; kind: string; value: string; updated: number }
export type Prayer = { time: string; place: string; jamaat: boolean; status: string }
export const mealNames = ['Breakfast', 'Lunch', 'Dinner']
export const triggers = ['After a meal', 'Tea or coffee', 'Stress', 'Social', 'Boredom', 'Other']
export const formatTimer = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
export function valueFor(user: Account, day: string, kind: string) {
  return user.logs?.find((log) => log.day === day && log.kind === kind)?.value
}
export function validLog(profile: Profile, kind: string, value: string) {
  const p = profile.prefs
  if (typeof kind !== 'string' || typeof value !== 'string' || value.length > 240) return false
  const clear = value === ''
  if (kind.startsWith('sleep:')) return validSleep(kind, value)
  if (kind === 'prices') return profile.tracks.includes('Smoke-free') && validPrices(value)
  if (kind === 'smoking')
    return (
      profile.tracks.includes('Smoke-free') &&
      (clear || validCounts(value) || /^(0|[1-9]\d{0,2})$/.test(value))
    )
  if (kind === 'trigger') return profile.tracks.includes('Smoke-free') && (clear || triggers.includes(value))
  if (kind === 'fast') return !!p?.fasting && (clear || fastStatuses.includes(value))
  if (kind === 'zikr') return !!p?.zikr && (clear || /^\d{1,6}$/.test(value))
  if (kind === 'dismiss') return clear || ['smoke', 'walk', 'start', 'keep'].includes(value)
  if (mealNames.includes(kind))
    return (
      !!p?.meals &&
      profile.tracks.includes(kind) &&
      (clear || eligible(p, kind).some((recipe) => recipe.id === value))
    )
  if (prayers.includes(kind) && p?.prayers) {
    if (clear) return true
    try {
      const o = JSON.parse(value)
      return (
        Object.keys(o).length === 4 &&
        typeof o.time === 'string' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(o.time) &&
        prayerPlaces.includes(o.place) &&
        typeof o.jamaat === 'boolean' &&
        prayerStatus.includes(o.status)
      )
    } catch {
      return false
    }
  }
  return false
}
export function smokingCount(user: Account, day: string) {
  const saved = valueFor(user, day, 'smoking')
  if (saved !== undefined) return totalCounts(parseCounts(saved))
  const entries = user.entries.filter((r) => r.date === day && r.metric === 'cigarettes')
  if (entries.length) return entries.reduce((s, r) => s + Number(r.value), 0)
  if (user.checks.some((c) => c.task === 'Smoke-free' && c.day === day && c.amount)) return 0
  return null
}
export function countsFor(user: Account, day: string): Counts {
  const saved = valueFor(user, day, 'smoking')
  return saved === undefined ? [0, 0, smokingCount(user, day) ?? 0] : parseCounts(saved)
}
export function spending(user: Account, end: string, days: number) {
  const counts: Counts = [0, 0, 0]
  let amount = 0,
    unknown = 0
  for (let i = 0; i < days; i++) {
    const day = dayOffset(end, -i)
    const c = countsFor(user, day)
    const daily = cost(c, pricesFor(user, day))
    amount += daily.amount
    unknown += daily.unknown
    for (const j of [0, 1, 2] as const) counts[j] += c[j]
  }
  return { counts, amount, unknown }
}
export function smokeStats(user: Account, end: string, days: number) {
  const values = Array.from({ length: days }, (_, i) => smokingCount(user, dayOffset(end, i + 1 - days)))
  const logged = values.filter((v): v is number => v !== null)
  const sum = logged.reduce((a, b) => a + b, 0)
  return {
    values,
    sum,
    days: logged.length,
    zero: logged.filter((n) => n === 0).length,
    average: logged.length ? sum / logged.length : null,
  }
}
export function advice(user: Account, day: string) {
  if (!user.profile || user.profile.prefs?.advice === false) return null
  const ignored = valueFor(user, day, 'dismiss')
  if (ignored) return null
  if (user.profile.tracks.includes('Smoke-free')) {
    const a = smokeStats(user, dayOffset(day, -1), 7),
      b = smokeStats(user, dayOffset(day, -8), 7)
    if (a.days >= 4 && b.days >= 4 && a.average !== null && b.average !== null && a.average !== b.average) {
      const improved = a.average < b.average
      const trigger = user.logs?.find(
        (x) => x.kind === 'trigger' && x.day <= day && x.day >= dayOffset(day, -7),
      )?.value
      return {
        kind: 'smoke',
        title: improved ? 'Fewer cigarettes per logged day' : 'More cigarettes per logged day',
        why:
          'Last 7 full days averaged ' +
          a.average.toFixed(1) +
          ' (' +
          a.days +
          ' logged), versus ' +
          b.average.toFixed(1) +
          ' (' +
          b.days +
          ' logged) the previous week.',
        action: improved
          ? 'Keep the routine that helped. Log another day for a clearer comparison.'
          : trigger
            ? 'You logged “' + trigger + '”. Plan a different activity for that moment.'
            : 'Try noting one trigger when you log your next cigarette.',
      }
    }
    if ((smokingCount(user, day) ?? 0) > 0 && !valueFor(user, day, 'trigger'))
      return {
        kind: 'smoke',
        title: 'Notice the trigger',
        why: 'You recorded a cigarette today.',
        action: 'Choose the situation that preceded it. This can help you plan for the next one.',
      }
  }
  if (user.profile.tracks.some((t) => t.endsWith('walk'))) {
    const recorded = weekOf(user, dayOffset(day, -1)).filter((w) => w.value !== null)
    const sum = recorded.reduce((n, w) => n + (w.value ?? 0), 0)
    const last = weekOf(user, dayOffset(day, -8))
    const lastSum = last.reduce((n, w) => n + (w.value ?? 0), 0)
    const target = user.profile.target
    if (
      readiness(user, day).windows.every((w) => w.met) &&
      readiness(user, day).next <= day &&
      sum >= target &&
      lastSum >= target &&
      target < 10080 &&
      recorded.length >= 3 &&
      last.filter((w) => w.value !== null).length >= 3
    ) {
      const next = Math.min(target + 5, Math.floor(Math.min(sum, lastSum)))
      if (next > target)
        return {
          kind: 'keep',
          target: next,
          title: 'Two weeks above your goal',
          why:
            'You logged ' +
            sum.toFixed(1) +
            ' and ' +
            lastSum.toFixed(1) +
            ' minutes in the last two 7-day periods.',
          action:
            'If comfortable, match your target to those logs at ' +
            next +
            ' minutes a week, or keep your goal.',
        }
    }
    if (sum >= user.profile.target)
      return {
        kind: 'keep',
        title: 'Walking target reached',
        why: sum.toFixed(0) + ' minutes in the last 7 full days.',
        action: 'Keep this target or review it in your routine settings if it felt comfortable.',
      }
    if (recorded.length >= 3 && sum < user.profile.target)
      return {
        kind: 'walk',
        title: 'Make room for your walk',
        why:
          sum.toFixed(0) +
          ' of ' +
          user.profile.target +
          ' minutes recorded across ' +
          recorded.length +
          ' days in the last 7 full days.',
        action: user.profile.tracks.includes('Evening walk')
          ? 'Try keeping the same target and picking a different evening in your routine.'
          : 'Review your weekly goal and choose a routine you can repeat.',
      }
  }
  return null
}
export type Recorder = (kind: string, value: string, day?: string) => Promise<boolean>
