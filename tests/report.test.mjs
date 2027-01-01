import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeReport, allSections, reportText } from '../shared/report.ts'
import { entry } from '../shared/health.ts'
const day = '2026-12-01'
const updated = Date.parse(day + 'T22:00Z')
const user = {
  email: 'private@example.test',
  scope: 'private-scope',
  profile: {
    zone: 'UTC',
    tracks: ['Smoke-free', 'Breakfast'],
    medicines: [{ name: 'Example med' }],
    alerts: { items: [{ topic: 'dose:example' }] },
  },
  entries: [entry('LDL', day, '95'), entry('cigarettes', day, '4'), entry('sleep', '2026-10-01', '8')],
  checks: [{ day, task: 'Breakfast', amount: 1 }],
  logs: [
    ['prices', '1050:1800'],
    ['smoking', '1:1:0'],
    ['sleep:' + updated, String(updated + 28800000)],
    ['dose:example', '{"status":"Taken"}'],
    ['Fajr', '{"place":"Home"}'],
    ['Breakfast', 'apple-oats'],
  ].map(([kind, value]) => ({ day, kind, value, updated })),
  batches: [{ id: 'private-batch', created: updated, count: 3 }],
}
test('All history exports every tracker with decoded values and excludes account identifiers', () => {
  const r = makeReport(user, day, 0, allSections)
  assert.equal(r.readings.length, 3)
  assert.equal(r.dailyLogs.length, 6)
  assert.equal(r.summary.knownSpendINR, 28.5)
  assert.equal(r.summary.cigarettes, 2)
  assert.equal(r.summary.totalTimeInBedMinutes, 480)
  for (const text of [JSON.stringify(r), reportText(r)]) {
    assert.doesNotMatch(text, /private/)
    for (const term of ['LDL', 'Taken', 'Home', 'Apple & walnut oats', '28.5', '480'])
      assert.ok(text.includes(term))
  }
})
test('Sections and inclusive time bounds also filter derived data', () => {
  const r = makeReport(user, '2026-12-07', 7, ['health', 'settings'])
  assert.equal(r.readings.length, 1)
  assert.doesNotMatch(JSON.stringify(r), /dose:|Example med|Fajr|Smoke-free|Breakfast|Taken|28.5/)
  const later = makeReport(user, '2026-12-08', 7, allSections)
  assert.equal(later.dailyLogs.length, 0)
  assert.equal(later.readings.length, 0)
  assert.equal(later.summary.knownSpendINR, null)
})
