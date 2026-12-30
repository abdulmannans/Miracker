import type { Preferences } from './preferences.ts'
import Papa from 'papaparse'

export const columns = [
  'date',
  'category',
  'metric',
  'value',
  'unit',
  'reference_low',
  'reference_high',
  'reference_text',
  'context',
] as const
export type Entry = Record<(typeof columns)[number], string>
export type Preview = { line: number; row: Entry; issue: string }
export const maxRows = 500
export const metrics: Record<string, [string, string, string]> = {
  height: ['body', 'Height', 'cm'],
  weight: ['body', 'Weight', 'kg'],
  resting_hr: ['body', 'Resting HR', 'bpm'],
  steps: ['activity', 'Steps', 'count'],
  walk_duration: ['activity', 'Walking', 'min'],
  walk_distance: ['activity', 'Walk distance', 'm'],
  row_repetitions: ['activity', 'Row repetitions', 'reps'],
  sleep: ['wellbeing', 'Sleep', 'h'],
  stress: ['wellbeing', 'Stress', '1-5'],
  cigarettes: ['habit', 'Cigarettes', 'count'],
  LDL: ['lab', 'LDL', 'mg/dL'],
  HDL: ['lab', 'HDL', 'mg/dL'],
  triglycerides: ['lab', 'Triglycerides', 'mg/dL'],
  HbA1c: ['lab', 'HbA1c', '%'],
  AST: ['lab', 'AST', 'U/L'],
  vitamin_D_25_OH: ['lab', 'Vitamin D', 'ng/mL'],
  vitamin_B12: ['lab', 'Vitamin B12', 'pg/mL'],
  diet: ['preference', 'Diet', ''],
  cuisine: ['preference', 'Cuisine', ''],
}
export function entry(metric: string, date: string, value: string): Entry {
  const [category, , unit] = metrics[metric]!
  return {
    date,
    category,
    metric,
    value,
    unit,
    reference_low: '',
    reference_high: '',
    reference_text: '',
    context: '',
  }
}
export function dayIn(zone: string, date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: zone,
  }).format(date)
}
export function validDay(s: string) {
  const d = new Date(s + 'T00:00:00Z')
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(+d) && d.toISOString().slice(0, 10) === s
}
export function dayOffset(day: string, n: number) {
  const stamp = new Date(day + 'T00:00:00Z')
  stamp.setUTCDate(stamp.getUTCDate() + n)
  return stamp.toISOString().slice(0, 10)
}
export function niceDate(day: string, weekday = false) {
  if (day.length === 7)
    return new Date(day + '-01T00:00:00Z').toLocaleDateString('en-GB', {
      timeZone: 'UTC',
      month: 'short',
      year: 'numeric',
    })
  return new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    weekday: weekday ? 'short' : undefined,
  })
}
export function keyFor(r: Entry) {
  return JSON.stringify([
    r.date,
    r.metric,
    r.metric === 'cuisine' ? r.value.toLowerCase() : r.context.toLowerCase(),
  ])
}
export function canonical(r: Entry) {
  return columns.map((k) =>
    ['value', 'reference_low', 'reference_high'].includes(k) && r[k] !== '' && r.category !== 'preference'
      ? Number(r[k])
      : r[k],
  )
}
export function asEntry(raw: unknown): Entry {
  if (!raw || typeof raw !== 'object' || columns.some((k) => typeof (raw as Entry)[k] !== 'string'))
    throw new Error('Invalid record')
  const row = Object.fromEntries(columns.map((k) => [k, (raw as Entry)[k].trim()])) as Entry
  const id = Object.keys(metrics).find((m) => m.toLowerCase() === row.metric.toLowerCase())
  if (id) row.metric = id
  row.category = row.category.toLowerCase()
  return row
}
const decimal = /^(?:\d+\.?\d*|\.\d+)$/
export function problem(r: Entry, today: string) {
  if (columns.some((k) => r[k].length > 180 || /^[=+@-]|[\u0000-\u001f]/.test(r[k])))
    return 'Remove formulas, negative values, line breaks or long text.'
  // Month-only lab results stay at their original precision in storage.
  const monthOnly = r.category === 'lab' && /^\d{4}-(0[1-9]|1[0-2])$/.test(r.date)
  if ((!monthOnly && !validDay(r.date)) || r.date > today) return 'Use a real date up to today (YYYY-MM-DD).'

  if (!Object.hasOwn(metrics, r.metric)) return 'Choose a metric from the template.'
  const spec = metrics[r.metric]!
  if (spec[0] !== r.category) return 'Expected category ' + spec[0] + '.'
  if (spec[2] !== r.unit) return spec[2] ? 'Expected unit ' + spec[2] + '.' : 'Leave the unit empty.'
  if (!r.value) return 'Enter a value.'
  const n = Number(r.value)
  if (r.category !== 'preference') {
    if (!decimal.test(r.value) || n > 1e9) return 'Use a non-negative decimal number.'
    if (['count', 'reps', 'bpm', '1-5'].includes(r.unit) && !Number.isInteger(n))
      return 'Enter a whole number.'
    if (r.category === 'body' && n === 0) return 'Enter a value above zero.'
    if (r.metric === 'sleep' && n > 24) return 'Use 0–24 hours.'
    if (r.metric === 'stress' && (n < 1 || n > 5)) return 'Use the 1–5 scale.'
    if (r.metric === 'walk_duration' && n > 1440) return 'Use at most 1,440 minutes.'
  }
  if ((r.reference_low || r.reference_high || r.reference_text) && r.category !== 'lab')
    return 'Only labs can include reference ranges.'
  if ([r.reference_low, r.reference_high].some((s) => s && (!decimal.test(s) || Number(s) > 1e9)))
    return 'Check reference bounds.'
  if (r.reference_low && r.reference_high && Number(r.reference_low) > Number(r.reference_high))
    return 'Lower bound exceeds upper bound.'
  return ''
}
export function parseCSV(text: string, today: string, existing: Entry[] = []): Preview[] {
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), {
    delimiter: ',',
    skipEmptyLines: 'greedy',
    preview: maxRows + 2,
  })
  const header = result.data.shift()?.map((c) => c.trim().toLowerCase()) ?? []
  if (result.errors.length) throw new Error('Malformed CSV. Check quotes and commas before importing.')
  if (header.length !== columns.length || !columns.every((k) => header.includes(k)))
    throw new Error('Use the nine column names in the Miracker template.')
  if (result.data.length > maxRows || result.meta.truncated)
    throw new Error('Import up to ' + maxRows + ' rows at a time.')
  const seen = new Map(existing.map((r) => [keyFor(r), r]))
  const preview: Preview[] = []
  result.data.forEach((cells, i) => {
    const row = asEntry(Object.fromEntries(header.map((k, j) => [k, cells[j] ?? ''])))
    if (
      cells.length === header.length &&
      !row.value &&
      !row.date &&
      !row.context &&
      !row.reference_text &&
      !row.reference_high &&
      !row.reference_low
    )
      return
    let issue = cells.length !== header.length ? 'Expected nine fields.' : problem(row, today)
    const previous = seen.get(keyFor(row))
    if (!issue && previous) {
      issue =
        JSON.stringify(canonical(previous)) === JSON.stringify(canonical(row))
          ? 'Duplicate'
          : 'Conflicting entry for this date. Check the original.'
    }
    if (!issue) seen.set(keyFor(row), row)
    preview.push({ line: i + 2, row, issue })
  })
  if (!preview.length) throw new Error('No observations found. Fill in at least one date and value.')
  return preview
}

export const defaultRoutine = [
  'Morning walk',
  'Breakfast',
  'Hydration',
  'Dinner',
  'Evening walk',
  'Wind down',
]
export const routines = [
  'Morning walk',
  'Breakfast',
  'Lunch',
  'Hydration',
  'Dinner',
  'Evening walk',
  'Strength training',
  'No sweet drinks',
  'Smoke-free',
  'Wind down',
]
export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export type Profile = {
  medicines?: import('./routine.ts').Medicine[]
  alerts?: import('./routine.ts').Alerts
  strengthDays?: string[]
  trainingSince?: string
  prefs?: Preferences
  zone: string
  goal: string
  tracks: string[]
  target: number
  eveningMinutes?: number
  eveningDays?: string[]
}

export function scheduled(profile: Profile, task: string, day: string) {
  if (!profile.tracks.includes(task)) return false
  const days =
    task === 'Strength training'
      ? profile.strengthDays
      : task === 'Evening walk'
        ? profile.eveningDays
        : undefined
  if (!days) return task !== 'Strength training'
  const index = (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7
  return days.includes(weekdays[index]!)
}
export const goals = ['Build consistency', 'Move more', 'Improve sleep', 'Track my health']
export function validProfile(p: Profile) {
  if (
    !p ||
    typeof p.zone !== 'string' ||
    !p.zone ||
    !goals.includes(p.goal) ||
    !Number.isInteger(p.target) ||
    p.target < 1 ||
    p.target > 10080 ||
    (p.eveningMinutes !== undefined &&
      (!Number.isInteger(p.eveningMinutes) || p.eveningMinutes < 2 || p.eveningMinutes > 180)) ||
    (p.eveningDays !== undefined &&
      (!Array.isArray(p.eveningDays) ||
        !p.eveningDays.length ||
        new Set(p.eveningDays).size !== p.eveningDays.length ||
        !p.eveningDays.every((day) => weekdays.includes(day)))) ||
    !Array.isArray(p.tracks) ||
    !p.tracks.length ||
    p.tracks.length !== new Set(p.tracks).size ||
    !p.tracks.every((t) => routines.includes(t))
  )
    return false
  try {
    dayIn(p.zone)
    return true
  } catch {
    return false
  }
}
export type Checkin = { day: string; task: string; amount: number }
export type Batch = { id: string; created: number; count: number }
export type Account = {
  scope?: string
  logs?: import('./daily.ts').Log[]
  email: string
  profile: Profile | null
  entries: Entry[]
  checks: Checkin[]
  batches: Batch[]
  local: boolean
}
