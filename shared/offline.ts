import { parseCounts, money, duration } from './tracking.ts'
import { keyFor, problem, dayIn, scheduled, type Account, type Entry } from './health.ts'
import { valueFor, validLog } from './daily.ts'
import { doseIssue } from './routine.ts'

export type Update =
  | { url: '/api/daily'; body: { day: string; kind: string; value: string; previous: string | null } }
  | {
      url: '/api/check'
      body: {
        day: string
        task: string
        amount: number
        elapsed?: number
        previous: number
        previousSeconds: string | null
        planned?: number
      }
    }
  | { url: '/api/entries'; body: { rows: [Entry]; manual: true } }
export type Pending = { id: string; owner: string; update: Update; label: string }
export function checkBody(user: Account, task: string, day: string, amount: number, elapsed?: number) {
  return {
    day,
    task,
    amount,
    elapsed,
    previous: user.checks.find((c) => c.day === day && c.task === task)?.amount ?? 0,
    previousSeconds: task === 'Evening walk' ? (valueFor(user, day, 'walk-seconds') ?? null) : null,
    planned: task === 'Evening walk' ? (user.profile?.eveningMinutes ?? 15) : undefined,
  }
}
export function checkAmount(body: Extract<Update, { url: '/api/check' }>['body']) {
  return body.amount && body.task === 'Evening walk' ? (body.planned ?? 15) : body.amount
}
export function describeUpdate(u: Update) {
  if (u.url === '/api/check') return u.body.day + ' · ' + u.body.task
  if (u.url === '/api/entries') return u.body.rows[0].date + ' · ' + u.body.rows[0].metric
  const kind = u.body.kind
  return (
    u.body.day +
    ' · ' +
    (kind.startsWith('dose:') ? 'Medication' : kind.startsWith('sleep:') ? 'Sleep' : kind)
  )
}
function findReading(user: Account, entry: Entry) {
  return user.entries.find((e) => keyFor(e) === keyFor(entry))
}
export function values(user: Account, u: Update) {
  if (u.url === '/api/check') {
    const b = u.body
    const current = checkBody(user, b.task, b.day, b.amount)
    const fmt = (n: number, seconds?: string | null) =>
      !n
        ? 'Unchecked'
        : seconds
          ? seconds + ' s'
          : b.task === 'Evening walk'
            ? n + ' min'
            : b.task === 'Hydration'
              ? n * 250 + ' ml'
              : 'Checked'
    return {
      local: fmt(checkAmount(b), String(b.elapsed ?? '')),
      server: fmt(current.previous, current.previousSeconds),
    }
  }
  if (u.url === '/api/entries') {
    const row = u.body.rows[0],
      stored = findReading(user, row)
    return {
      local: row.value + ' ' + row.unit,
      server: stored ? stored.value + ' ' + stored.unit : 'No entry',
    }
  }
  const { kind, day, value } = u.body
  const format = (v?: string) => {
    if (!v) return 'Unlogged'
    if (kind === 'smoking') {
      const [small, large, unknown] = parseCounts(v)
      return small + ' small · ' + large + ' large · ' + unknown + ' unspecified'
    }
    if (kind === 'prices')
      return v
        .split(':')
        .map((x) => (x === '-' ? '—' : money(Number(x))))
        .join(' / ')
    if (kind.startsWith('sleep:'))
      return v === 'running' ? 'In bed' : duration(Number(v) - Number(kind.slice(6)))
    if (kind.startsWith('dose:')) {
      const d = JSON.parse(v)
      return [d.name, d.dose, d.status, d.actual].join(' · ')
    }
    return v
  }
  return { local: format(value), server: format(valueFor(user, day, kind)) }
}
export function reconcile(user: Account, u: Update): 'applied' | 'send' | 'conflict' {
  if (u.url === '/api/check') {
    const b = u.body
    const c = checkBody(user, b.task, b.day, b.amount)
    if (c.previous === checkAmount(b) && c.previousSeconds === (b.elapsed ? String(b.elapsed) : null))
      return 'applied'
    return c.previous === b.previous && c.previousSeconds === b.previousSeconds && c.planned === b.planned
      ? 'send'
      : 'conflict'
  }
  if (u.url === '/api/entries') {
    const row = u.body.rows[0],
      stored = findReading(user, row)
    if (!stored) return 'send'
    return JSON.stringify(row) === JSON.stringify(stored) ? 'applied' : 'conflict'
  }
  const b = u.body,
    server = valueFor(user, b.day, b.kind) ?? null
  if (server === (b.value || null)) return 'applied'
  return server === b.previous ? 'send' : 'conflict'
}
export function updateIssue(user: Account, u: Update) {
  const p = user.profile!
  if (u.url === '/api/entries') {
    const r = u.body.rows[0]
    return problem(r, dayIn(p.zone)) || (findReading(user, r) ? 'This reading already exists.' : '')
  }
  const b = u.body
  if (u.url === '/api/daily') {
    const { day, kind, value } = u.body
    if (kind.startsWith('dose:')) return doseIssue(p, day, kind, value)
    return validLog(p, kind, value) ? '' : 'Check this entry against your saved settings.'
  }
  return scheduled(p, u.body.task, b.day) ? '' : 'This activity is no longer scheduled.'
}
export function project(user: Account, u: Update): Account {
  const copy = { ...user, logs: [...(user.logs ?? [])], checks: [...user.checks], entries: [...user.entries] }
  if (u.url === '/api/entries') {
    const row = u.body.rows[0]
    copy.entries = [row, ...copy.entries.filter((e) => keyFor(e) !== keyFor(row))]
    return copy
  }
  const day = u.body.day
  function log(kind: string, value: string) {
    copy.logs = copy.logs.filter((r) => r.kind !== kind || r.day !== day)
    if (value) copy.logs.unshift({ kind, day, value, updated: Date.now() })
  }
  function check(task: string, amount: number) {
    copy.checks = copy.checks.filter((c) => c.day !== day || c.task !== task)
    if (amount) copy.checks.unshift({ day, task, amount })
  }
  if (u.url === '/api/daily') {
    const { kind, value } = u.body
    log(kind, value)
    if (kind === 'smoking') {
      check('Smoke-free', value === '0' ? 1 : 0)
      if (!value || value === '0') log('trigger', '')
    }
  } else {
    check(u.body.task, checkAmount(u.body))
    if (u.body.task === 'Evening walk') log('walk-seconds', String(u.body.elapsed ?? ''))
  }
  return copy
}
