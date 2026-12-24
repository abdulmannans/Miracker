import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { healthCards } from '../shared/cards.ts'
import {
  scheduled,
  niceDate,
  columns,
  entry,
  parseCSV,
  problem,
  dayOffset,
  validProfile,
} from '../shared/health.ts'
import { weekOf, progress } from '../shared/progress.ts'
const today = '2026-06-10'
const head = columns.join(',') + '\n'
const csv = (file) => readFileSync(new URL('../public/miracker-' + file + '.csv', import.meta.url), 'utf8')
test('blank template imports nothing and the example round-trips', () => {
  assert.throws(() => parseCSV(csv('template'), today), /No observations/)
  const preview = parseCSV(csv('example'), today)
  assert.ok(preview.length >= 24 && preview.every((p) => !p.issue))
  assert.equal(preview.filter((p) => p.row.metric === 'cuisine').length, 2)
  assert.ok(preview.some((p) => p.row.context.includes(',')))
  assert.ok(preview.some((p) => p.row.value === '0'))
  assert.ok(
    parseCSV(
      csv('example'),
      today,
      preview.map((r) => r.row),
    ).every((p) => p.issue === 'Duplicate'),
  )
})
test('UTF-8 BOM, mixed case, quoted commas, lab ranges and unused template lines', () => {
  const list = parseCSV(
    '\uFEFF' + head + ',body,height,,cm,,,,\n2026-01-10,lab,ldl,123,mg/dL,5,164,"lab, report",First\n',
    today,
  )
  assert.deepEqual(list, [
    {
      row: {
        ...entry('LDL', '2026-01-10', '123'),
        reference_low: '5',
        reference_high: '164',
        reference_text: 'lab, report',
        context: 'First',
      },
      line: 3,
      issue: '',
    },
  ])
})
test('duplicate numbers and conflicts are distinguished', () => {
  const lines = ['75', '75.00', '65'].map((v) => [today, 'body', 'weight', v, 'kg', '', '', '', ''].join(','))
  const rows = parseCSV(head + lines.join('\n'), today)
  assert.equal(rows[0].issue, '')
  assert.equal(rows[1].issue, 'Duplicate')
  assert.match(rows[2].issue, /Conflicting/)
})
test('bad headers, quoting, too many rows and malformed cells', () => {
  const row = today + ',body,weight,71,kg,,,,\n'
  assert.throws(() => parseCSV('x,y\n', today), /column/)
  assert.throws(() => parseCSV(head + '"xxx', today), /Malformed/)
  assert.equal(parseCSV(head + row.repeat(500), today).length, 500)
  assert.throws(() => parseCSV(head + row.repeat(501), today), /500/)
  assert.match(parseCSV(head + 'a,b,c\n', today)[0].issue, /nine fields/)
})
test('reject invalid dates, units, measurements and formulas', () => {
  const base = entry('LDL', today, '111')
  for (const fields of [
    { metric: '__proto__' },
    { date: '2026-02-29' },
    { date: '2026-06-11' },
    { unit: 'kg' },
    { context: '=2+1' },
    { value: 'NaN' },
    { reference_low: '5', reference_high: '2' },
  ]) {
    assert.ok(problem({ ...base, ...fields }, today))
  }
  for (const [metric, value] of [
    ['sleep', '25'],
    ['weight', '0'],
    ['stress', '6'],
    ['steps', '1.1'],
    ['diet', '@text'],
  ])
    assert.ok(problem(entry(metric, today, value), today))
})
test('setup validates goals, time zones and activities', () => {
  const profile = { goal: 'Move more', zone: 'UTC', tracks: ['Evening walk'], target: 120 }
  assert.ok(validProfile(profile))
  for (const change of [
    { zone: 'invalid' },
    { tracks: [] },
    { target: -1 },
    { tracks: ['Dinner', 'Dinner'] },
    { goal: 'bad' },
  ])
    assert.equal(validProfile({ ...profile, ...change }), false)
})
test('no duplicated minutes, missing days stay unknown and XP is derived from check-ins', () => {
  const user = {
    entries: [entry('walk_duration', today, '14'), entry('walk_duration', dayOffset(today, -2), '0')],
    checks: Array.from({ length: 20 }, (_, i) => ({
      day: dayOffset(today, -i),
      task: 'Evening walk',
      amount: 1,
    })),
  }
  assert.equal(weekOf(user, today)[6].value, 14)
  assert.equal(weekOf(user, today)[5].value, 15)
  assert.equal(weekOf(user, today)[4].value, 0)
  assert.equal(progress(user, today).xp, 250)
  assert.equal(progress(user, today).streak, 20)
  user.checks = []
  assert.equal(weekOf(user, today)[5].value, null)
  assert.equal(progress(user, today).xp, 0)
})
test('preserve partial dates only for labs and show the latest available readings', () => {
  const results = [
    entry('AST', '2025-11', '22'),
    entry('LDL', '2026-04-03', '109'),
    entry('HDL', '2026-04-03', '56'),
  ]
  assert.equal(problem(results[0], today), '')
  assert.equal(niceDate('2025-11'), 'Nov 2025')
  for (const date of ['2026-07', '2026-13', '2025-00']) assert.ok(problem(entry('AST', date, '22'), today))
  assert.ok(problem(entry('steps', '2026-01', '800'), today))
  assert.deepEqual(
    healthCards(results).map((card) => card.id),
    ['LDL', 'HDL', 'AST'],
  )
  const groups = healthCards([...results, entry('LDL', '2026-04-09', '103')], ['AST'])
  assert.deepEqual(
    groups.map((card) => card.id),
    ['AST', 'LDL', 'HDL'],
  )
  assert.equal(groups[1].last.value, '103')
  assert.equal(groups[1].previous.value, '109')
  assert.deepEqual(healthCards([]), [])
})
test('scheduled walks show on chosen days, and minutes are retained on completion', () => {
  const profile = {
    zone: 'UTC',
    goal: 'Move more',
    tracks: ['Evening walk'],
    target: 60,
    eveningDays: ['Wed', 'Thu', 'Sun'],
    eveningMinutes: 20,
  }
  assert.equal(validProfile(profile), true)
  assert.equal(validProfile({ ...profile, eveningDays: ['Foo'] }), false)
  assert.equal(validProfile({ ...profile, eveningMinutes: 0 }), false)
  assert.equal(scheduled(profile, 'Evening walk', today), true)
  assert.equal(scheduled(profile, 'Evening walk', dayOffset(today, -1)), false)
  const user = { profile, entries: [], checks: [{ day: today, task: 'Evening walk', amount: 12 }] }
  assert.equal(weekOf(user, today)[6].value, 12)
  assert.equal(progress(user, today).xp, 10)
})
