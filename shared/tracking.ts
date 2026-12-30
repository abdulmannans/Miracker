import { dayOffset, type Account } from './health.ts'

export const sizes = ['Small', 'Large', 'Unspecified'] as const
export type Counts = [number, number, number]
export function validCounts(value: string) {
  if (!/^(0|[1-9]\d{0,2})(:(0|[1-9]\d{0,2})){2}$/.test(value)) return false
  const total = totalCounts(parseCounts(value))
  return total > 0 && total <= 999
}
export function parseCounts(value: string): Counts {
  if (!value.includes(':')) return [0, 0, Number(value)]
  return value.split(':').map(Number) as Counts
}
export const totalCounts = (counts: Counts) => counts[0] + counts[1] + counts[2]
export const encodeCounts = (counts: Counts) => (totalCounts(counts) === 0 ? '0' : counts.join(':'))
export function validPrices(value: string) {
  return /^(0|[1-9]\d{0,7}|-):(0|[1-9]\d{0,7}|-)$/.test(value)
}
// A rate is stored in paise. Missing rates are distinct from a free cigarette.
export function pricesFor(user: Account, day: string) {
  let latest = '',
    rates = '-:-'
  for (const row of user.logs ?? [])
    if (row.kind === 'prices' && row.day <= day && row.day > latest) {
      latest = row.day
      rates = row.value
    }
  return rates.split(':').map((x) => (x === '-' ? null : Number(x)))
}
export function cost(counts: Counts, prices: (number | null)[]) {
  let amount = 0,
    unknown = counts[2]
  for (const i of [0, 1] as const) {
    const price = prices[i]
    if (price == null) unknown += counts[i]
    else amount += counts[i] * price
  }
  return { amount, unknown }
}
export const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100)
export function validSleep(kind: string, value: string, now = Date.now()) {
  if (!/^sleep:\d{13}$/.test(kind)) return false
  const start = Number(kind.slice(6))
  if (start > now + 60000) return false
  if (value === '' || value === 'running') return true
  const end = Number(value)
  return /^\d{13}$/.test(value) && end > start && end <= now + 60000 && end - start <= 86400000
}
export function sessions(user: Account) {
  return (user.logs ?? [])
    .filter((l) => l.kind.startsWith('sleep:'))
    .map((l) => ({
      ...l,
      start: Number(l.kind.slice(6)),
      end: l.value === 'running' ? null : Number(l.value),
    }))
    .sort((a, b) => b.start - a.start)
}
export function sleepWeek(user: Account, today: string) {
  const totals = new Map<string, number>()
  for (const { day, start, end } of sessions(user)) {
    if (end && day >= dayOffset(today, -6) && day <= today)
      totals.set(day, (totals.get(day) ?? 0) + end - start)
  }
  return totals
}
export function duration(ms: number) {
  if (ms < 60000) return '<1 min'
  const minutes = Math.floor(ms / 60000)
  return Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm'
}
