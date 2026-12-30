import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spending, validLog, smokingCount } from '../shared/daily.ts'
import { duration, sleepWeek, validSleep, encodeCounts, money } from '../shared/tracking.ts'
import { project } from '../shared/offline.ts'

const profile = { tracks: ['Smoke-free'], zone: 'UTC' }
const account = { profile, checks: [], entries: [], logs: [] }
test('Historical rates, unpriced sizes, legacy counts and explicit zero', () => {
  const user = {
    ...account,
    logs: [
      { day: '2026-06-02', kind: 'prices', value: '1050:1800' },
      { day: '2026-06-01', kind: 'prices', value: '800:-' },
      { day: '2026-06-01', kind: 'smoking', value: '2:1:0' },
      { day: '2026-06-02', kind: 'smoking', value: '4' },
      { day: '2026-06-03', kind: 'smoking', value: '1:1:0' },
    ],
  }
  assert.deepEqual(spending(user, '2026-06-03', 7), { counts: [3, 2, 4], amount: 4450, unknown: 5 })
  assert.equal(money(4450), '₹44.50')
  assert.equal(smokingCount(user, '2026-06-01'), 3)
  assert.equal(encodeCounts([0, 0, 0]), '0')
  for (const v of ['0:0:0', '1:-2:0', '999:1:0', '0:2.5:0'])
    assert.equal(validLog(profile, 'smoking', v), false)
  assert.equal(validLog(profile, 'prices', '-100:90'), false)
})
test('An offline sleep session crosses midnight and stays with its bedtime', () => {
  const start = Date.parse('2026-06-01T23:30Z')
  const end = start + 27000000
  const kind = 'sleep:' + start
  const body = { day: '2026-06-01', kind, value: 'running', previous: null }
  const sleeping = project(account, { url: '/api/daily', body })
  assert.equal(sleepWeek(sleeping, '2026-06-02').size, 0)
  const awake = project(sleeping, {
    url: '/api/daily',
    body: { ...body, value: String(end), previous: 'running' },
  })
  assert.equal(duration(sleepWeek(awake, '2026-06-02').get(body.day)), '7h 30m')
  assert.equal(validSleep(kind, String(end), end), true)
  assert.equal(validSleep(kind, String(start - 1), end), false)
  assert.equal(validSleep(kind, String(start + 86400001), start + 86400001), false)
})
