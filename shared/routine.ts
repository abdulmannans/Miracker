import { dayOffset, validDay, weekdays, routines, scheduled, type Account, type Profile } from './health.ts'
import { prayers, fastDay } from './preferences.ts'
import { completed, walkMinutes } from './progress.ts'

export type Medicine = {
  id: string
  name: string
  dose: string
  start: string
  end: string
  days: string[]
  time: string
}
export type Dose = {
  status: 'Taken' | 'Missed'
  actual: string
  name: string
  dose: string
  scheduled: string
  zone: string
}
export type Reminder = { id: string; topic: string; days: string[]; time: string }
export type Alerts = { quiet: boolean; from: string; until: string; items: Reminder[] }
export const blankAlerts = (): Alerts => ({ quiet: true, from: '22:00', until: '07:00', items: [] })
const isTime = (v: string) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const isId = (v: string) => typeof v === 'string' && /^[a-z0-9-]{8,48}$/.test(v)
export const validDays = (a: string[]) =>
  Array.isArray(a) &&
  a.length > 0 &&
  a.length <= 7 &&
  new Set(a).size === a.length &&
  a.every((d) => weekdays.includes(d))
export const onWeekday = (days: string[], day: string) =>
  days.includes(weekdays[(new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7]!)
export function localStamp(zone: string, date = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (name: string) => parts.find((p) => p.type === name)!.value
  return get('year') + '-' + get('month') + '-' + get('day') + 'T' + get('hour') + ':' + get('minute')
}
export const medDue = (med: Medicine, day: string) =>
  med.start <= day && (!med.end || day <= med.end) && onWeekday(med.days, day)
export function reminderTopics(p: Profile) {
  const topics: Record<string, string> = {}
  for (const t of p.tracks) topics[t] = t === 'Smoke-free' ? 'Cigarette log' : t
  for (const med of p.medicines ?? []) topics['dose:' + med.id] = med.name + ' · ' + med.time
  if (p.prefs?.prayers) for (const name of prayers) topics[name] = name
  if (p.prefs?.zikr) topics.zikr = 'Zikr'
  if (p.prefs?.fasting) topics.fast = 'Planned fast'
  return topics
}
export function scheduleIssue(p: Profile) {
  const meds = p.medicines ?? []
  if (!Array.isArray(meds) || meds.length > 30) return 'Use up to 30 medication slots.'
  const ids = new Set<string>()
  for (const m of meds) {
    if (
      !m ||
      !isId(m.id) ||
      ids.has(m.id) ||
      !['name', 'dose'].every((k) => {
        const v = m[k as 'name' | 'dose']
        return typeof v === 'string' && !!v.trim() && v.length <= 80 && !/[\u0000-\u001f]/.test(v)
      }) ||
      !isTime(m.time) ||
      !validDays(m.days) ||
      typeof m.start !== 'string' ||
      !validDay(m.start) ||
      typeof m.end !== 'string' ||
      (m.end && (!validDay(m.end) || m.end < m.start))
    )
      return 'Check each medication name, prescribed dose, time, days and dates.'
    ids.add(m.id)
    if (
      meds.some(
        (n) =>
          n &&
          n !== m &&
          typeof n.name === 'string' &&
          n.name.trim().toLowerCase() === m.name.trim().toLowerCase() &&
          n.time === m.time &&
          (!n.end || n.end >= m.start) &&
          (!m.end || m.end >= n.start) &&
          Array.isArray(n.days) &&
          n.days.some((d) => m.days.includes(d)),
      )
    )
      return 'That medicine already has a slot at this time.'
  }
  if (p.tracks.includes('Strength training') && !validDays(p.strengthDays!))
    return 'Choose at least one strength day.'
  const a = p.alerts
  if (a === undefined) return ''
  if (
    !a ||
    typeof a.quiet !== 'boolean' ||
    !isTime(a.from) ||
    !isTime(a.until) ||
    (a.quiet && a.from === a.until) ||
    !Array.isArray(a.items) ||
    a.items.length > 50
  )
    return 'Check reminder times and quiet hours.'
  const topics = reminderTopics(p)
  for (const r of a.items) {
    if (
      !r ||
      !isId(r.id) ||
      ids.has(r.id) ||
      typeof r.topic !== 'string' ||
      !Object.hasOwn(topics, r.topic) ||
      !isTime(r.time) ||
      !validDays(r.days)
    )
      return 'Choose an active routine, time and weekdays for each reminder.'
    if (
      a.items.some(
        (n) =>
          n &&
          n !== r &&
          n.time === r.time &&
          n.topic === r.topic &&
          Array.isArray(n.days) &&
          n.days.some((d) => r.days.includes(d)),
      )
    )
      return 'Remove overlapping reminders for the same item.'
    ids.add(r.id)
  }
  return ''
}
export function doseIssue(p: Profile, day: string, kind: string, value: string, now = localStamp(p.zone)) {
  const med = p.medicines?.find((m) => kind === 'dose:' + m.id)
  if (!med || !validDay(day) || day > now.slice(0, 10) || !medDue(med, day))
    return 'That dose is outside the saved schedule.'
  if (value === '') return ''
  try {
    const d: Dose = JSON.parse(value)
    if (
      !d ||
      Object.keys(d).length !== 6 ||
      d.name !== med.name ||
      d.dose !== med.dose ||
      d.scheduled !== med.time ||
      d.zone !== p.zone
    )
      return 'The schedule changed. Review this dose.'
    if (d.status === 'Missed' && d.actual === '') return ''
    if (
      d.status === 'Taken' &&
      typeof d.actual === 'string' &&
      d.actual.length === 16 &&
      d.actual[10] === 'T' &&
      isTime(d.actual.slice(11)) &&
      [day, dayOffset(day, 1)].includes(d.actual.slice(0, 10)) &&
      d.actual <= now
    )
      return ''
  } catch {}
  return 'Choose Taken with an actual time on the scheduled or following day, or Missed.'
}
export function quietAt(a: Alerts, time: string) {
  return a.quiet && (a.from < a.until ? time >= a.from && time < a.until : time >= a.from || time < a.until)
}
export function dueReminders(user: Pick<Account, 'profile' | 'checks' | 'logs'>, stamp: string) {
  const p = user.profile,
    a = p?.alerts
  if (!p || !a) return []
  const [day, time] = stamp.split('T') as [string, string]
  if (quietAt(a, time)) return []
  return a.items.filter((r) => {
    if (r.time !== time || !onWeekday(r.days, day)) return false
    const med = p.medicines?.find((m) => 'dose:' + m.id === r.topic)
    const kind = r.topic === 'Smoke-free' ? 'smoking' : r.topic
    if (user.logs?.some((l) => l.day === day && l.kind === kind)) return false
    if (med) return medDue(med, day)
    if (r.topic === 'fast') return !!p.prefs?.fasting && fastDay(day, p.prefs).planned
    if (!routines.includes(r.topic)) return Object.hasOwn(reminderTopics(p), r.topic)
    return (
      scheduled(p, r.topic, day) &&
      !user.checks.some((c) => c.day === day && c.task === r.topic && completed(c))
    )
  })
}

export type Decision = { action: 'hold' | 'strength' | 'walk'; before: string; after: string }
export const exerciseSummary = (p: Profile) =>
  [
    p.tracks.includes('Morning walk') ? 'Morning walk' : '',
    p.tracks.includes('Evening walk')
      ? (p.eveningMinutes ?? 15) +
        ' min evenings · ' +
        ((p.eveningDays ?? weekdays).length === 7 ? 'every day' : p.eveningDays!.join(', '))
      : '',
    p.tracks.includes('Strength training') ? 'Strength · ' + p.strengthDays?.join(', ') : '',
  ]
    .filter(Boolean)
    .join(' / ')
export function readiness(user: Account, today: string) {
  const p = user.profile!
  const strength = p.tracks.includes('Strength training')
  const exercises = p.tracks.filter((t) => t.endsWith('walk') || t === 'Strength training')
  const windows = [-14, -7].map((offset) => {
    let planned = 0,
      done = 0,
      logged = 0
    const perTask = exercises.map((task) => ({ task, planned: 0, done: 0 }))
    const start = dayOffset(today, offset)
    for (let i = 0; i < 7; i++) {
      const day = dayOffset(start, i)
      for (const part of perTask) {
        const { task } = part
        if (!scheduled(p, task, day)) continue
        planned++
        part.planned++
        const c = user.checks.find((c) => c.day === day && c.task === task)
        if (!c || !completed(c)) continue
        logged++
        if (task !== 'Evening walk' || walkMinutes(c, user) >= (p.eveningMinutes ?? 15)) {
          done++
          part.done++
        }
      }
    }
    return {
      start,
      planned,
      logged,
      done,
      perTask,
      met:
        planned > 0 &&
        perTask.every((part) => part.planned > 0 && part.done >= Math.ceil(part.planned * 0.8)),
    }
  })
  const decisions = (user.logs ?? [])
    .filter((l) => l.kind === 'exercise-review')
    .sort((a, b) => b.day.localeCompare(a.day))
  const last = decisions[0]
  const reviewDate = last ? dayOffset(last.day, JSON.parse(last.value).action === 'hold' ? 7 : 14) : ''
  const next = [reviewDate, p.trainingSince ? dayOffset(p.trainingSince, 14) : ''].sort().pop()!
  const consistent = windows.every((w) => w.met) && today >= next
  const canWalk = consistent && p.tracks.includes('Evening walk') && (p.eveningMinutes ?? 15) < 180
  const canStrength = consistent && (!strength || (p.strengthDays?.length ?? 0) < 2)
  return {
    windows,
    decisions,
    next,
    canWalk,
    canStrength,
    ready: canWalk || canStrength,
    strength,
    exercises,
  }
}
export type Choice = { action: Decision['action']; minutes?: number; weekday?: string }
export function approvedPlan(user: Account, today: string, choice: Choice): Profile | null {
  const p = user.profile!
  const report = readiness(user, today)
  if (!report.ready || p.prefs?.advice === false) return null
  if (choice.action === 'hold') return p
  if (
    choice.action === 'strength' &&
    report.canStrength &&
    choice.weekday &&
    weekdays.includes(choice.weekday) &&
    !p.strengthDays?.includes(choice.weekday)
  ) {
    return {
      ...p,
      tracks: [...new Set([...p.tracks, 'Strength training'])],
      strengthDays: [...(p.strengthDays ?? []), choice.weekday],
      trainingSince: today,
    }
  }
  const before = p.eveningMinutes ?? 15
  if (
    choice.action === 'walk' &&
    report.canWalk &&
    choice.minutes &&
    Number.isInteger(choice.minutes) &&
    choice.minutes > before &&
    choice.minutes <= Math.min(180, before + 2)
  ) {
    return { ...p, eveningMinutes: choice.minutes, trainingSince: today }
  }
  return null
}
