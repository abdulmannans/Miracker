import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayOffset, weekdays, entry } from '../shared/health.ts'
import {
  readiness,
  approvedPlan,
  scheduleIssue,
  localStamp,
  quietAt,
  dueReminders,
  blankAlerts,
  doseIssue,
} from '../shared/routine.ts'
import { project, reconcile, checkBody } from '../shared/offline.ts'
const day = '2026-05-18'
const med = {
  id: 'synthetic1',
  name: 'Example',
  dose: 'As prescribed',
  start: '2026-05-01',
  end: '',
  time: '21:00',
  days: ['Mon', 'Wed'],
}
function user() {
  return {
    scope: 'test',
    profile: {
      goal: 'Move more',
      tracks: ['Evening walk'],
      zone: 'UTC',
      eveningMinutes: 12,
      eveningDays: weekdays.slice(0, 5),
      target: 60,
      medicines: [med],
    },
    logs: [],
    entries: [],
    checks: [],
  }
}
function consistent() {
  const u = user()
  for (const offset of [-14, -7])
    for (let i = 0; i < 4; i++)
      u.checks.push({ task: 'Evening walk', day: dayOffset(day, offset + i), amount: 12 })
  return u
}
test('80% in each week excludes days off, today and short timers', () => {
  const u = consistent()
  assert.equal(readiness(u, day).ready, true)
  u.checks.push(
    { task: 'Evening walk', day, amount: 12 },
    { task: 'Evening walk', day: dayOffset(day, -1), amount: 12 },
  )
  u.logs.push({ kind: 'walk-seconds', day: dayOffset(day, -14), value: '719' })
  const result = readiness(u, day)
  assert.equal(result.ready, false)
  assert.deepEqual(
    result.windows.map((w) => [w.done, w.logged, w.planned]),
    [
      [3, 4, 5],
      [4, 4, 5],
    ],
  )
  assert.equal(approvedPlan(u, day, { action: 'strength', weekday: 'Fri' }), null)
})
test('proposals are bounded, never mutate a profile, and cannot skip an inconsistent strength week', () => {
  const u = consistent()
  const old = structuredClone(u)
  assert.equal(approvedPlan(u, day, { action: 'walk', minutes: 15 }), null)
  const next = approvedPlan(u, day, { action: 'walk', minutes: 14 })
  assert.equal(next.eveningMinutes, 14)
  assert.equal(next.target, 60)
  assert.deepEqual(u, old)
  assert.equal(readiness({ ...u, profile: next }, day).ready, false)
  u.profile.tracks.push('Strength training')
  u.profile.strengthDays = ['Fri']
  assert.equal(readiness(u, day).ready, false)
  for (const offset of [-10, -3])
    u.checks.push({ task: 'Strength training', day: dayOffset(day, offset), amount: 1 })
  assert.equal(readiness(u, day).canStrength, true)
  u.logs.push({ kind: 'exercise-review', day: dayOffset(day, -1), value: '{"action":"hold"}' })
  assert.equal(readiness(u, day).ready, false)
})
test('quiet hours wrap past midnight and reminders honor weekdays, completion and zone boundaries', () => {
  const u = user()
  const a = blankAlerts()
  assert.ok(quietAt(a, '22:00') && quietAt(a, '01:00') && !quietAt(a, '07:00'))
  a.items.push({ id: 'test-id-1', days: weekdays, topic: 'Evening walk', time: '20:30' })
  u.profile.alerts = a
  assert.equal(scheduleIssue(u.profile), '')
  assert.equal(dueReminders(u, day + 'T20:30').length, 1)
  assert.equal(dueReminders(u, '2026-05-17T20:30').length, 0)
  assert.equal(dueReminders(u, day + 'T20:31').length, 0)
  u.checks.push({ day, task: 'Evening walk', amount: 12 })
  assert.equal(dueReminders(u, day + 'T20:30').length, 0)
  assert.equal(localStamp('Asia/Kolkata', new Date('2026-05-17T19:30:00Z')), day + 'T01:00')
  assert.equal(localStamp('America/New_York', new Date('2026-03-08T07:00:00Z')), '2026-03-08T03:00')
})
test('medication, scheduled weekday and completed logs independently control reminders', () => {
  const u = user()
  u.profile.alerts = {
    ...blankAlerts(),
    items: [{ id: 'test-id-2', days: weekdays, topic: 'dose:synthetic1', time: '21:00' }],
  }
  assert.equal(dueReminders(u, day + 'T21:00').length, 1)
  assert.equal(dueReminders(u, dayOffset(day, 1) + 'T21:00').length, 0)
  u.logs.push({ kind: 'dose:synthetic1', day, value: 'recorded' })
  assert.equal(dueReminders(u, day + 'T21:00').length, 0)
  u.profile.alerts.items[0].topic = 'Not a task'
  assert.ok(scheduleIssue(u.profile))
})
test('dose time cannot be in the future and a missed record has no actual time', () => {
  const { profile } = user(),
    now = day + 'T20:00'
  const data = {
    name: med.name,
    dose: med.dose,
    zone: 'UTC',
    scheduled: med.time,
    status: 'Taken',
    actual: day + 'T21:00',
  }
  const issue = () => doseIssue(profile, day, 'dose:' + med.id, JSON.stringify(data), now)
  assert.ok(issue())
  data.status = 'Missed'
  assert.ok(issue())
  data.actual = ''
  assert.equal(issue(), '')
  data.status = 'Taken'
  assert.ok(issue())
  data.actual = now
  assert.equal(issue(), '')
})
test('offline replay preserves elapsed seconds, handles identical retries and detects conflicting changes', () => {
  const u = user()
  const update = { url: '/api/check', body: checkBody(u, 'Evening walk', day, 1, 125) }
  assert.equal(reconcile(u, update), 'send')
  const local = project(u, update)
  assert.equal(local.logs[0].value, '125')
  assert.equal(reconcile(local, update), 'applied')
  assert.equal(
    reconcile(project(u, { ...update, body: { ...update.body, elapsed: 124 } }), update),
    'conflict',
  )
  assert.equal(u.checks.length, 0)
  const reading = { url: '/api/entries', body: { manual: true, rows: [entry('weight', day, '75')] } }
  assert.equal(reconcile(project(local, reading), reading), 'applied')
  local.entries.push(entry('weight', day, '71'))
  assert.equal(reconcile(local, reading), 'conflict')
})
