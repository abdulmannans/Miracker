import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, validPreferences, adultBMI, fastDay } from '../shared/preferences.ts'
import { smokingCount, smokeStats, validLog, advice, formatTimer } from '../shared/daily.ts'
import { catalogue, eligible, optionsFor } from '../shared/recipes.ts'
import { entry, dayOffset } from '../shared/health.ts'
import { weekOf, progress } from '../shared/progress.ts'
const day = '2026-06-01'
const fixture = () => ({
  profile: {
    tracks: ['Smoke-free', 'Evening walk', 'Breakfast', 'Lunch', 'Dinner'],
    target: 120,
    prefs: { ...defaults(), meals: true },
  },
  entries: [],
  checks: [],
  logs: [],
})

test('adult BMI is optional, uses centimetres and handles missing inputs', () => {
  assert.equal(adultBMI(180, 0), null)
  assert.equal(adultBMI(NaN, 70), null)
  assert.equal(adultBMI(200, 100).category, 'Overweight')
  assert.equal(adultBMI(200, 120).category, 'Obesity')
  assert.equal(adultBMI(200, 74).category, 'Healthy weight')
  assert.equal(adultBMI(170, 60).value, '20.8')
  assert.ok(validPreferences(defaults()))
  assert.ok(!validPreferences({ ...defaults(), allergies: ['anything'] }))
  assert.ok(!validPreferences({ ...defaults(), cuisines: null }))
  assert.ok(!validPreferences({ ...defaults(), meals: 1 }))
})
test('recipes rotate, respect saved swaps and never restore a now-excluded dish', () => {
  const user = fixture()
  const p = user.profile.prefs
  assert.equal(new Set(catalogue.map((r) => r.id)).size, catalogue.length)
  assert.ok(catalogue.every((r) => r.ingredients.length >= 3 && r.steps.length >= 2))
  for (const meal of ['Breakfast', 'Lunch', 'Dinner']) {
    const first = optionsFor(user, day, meal)[0].id
    assert.equal(optionsFor(user, day, meal)[0].id, first)
    assert.notEqual(optionsFor(user, dayOffset(day, 1), meal)[0].id, first)
  }
  assert.notEqual(optionsFor(user, day, 'Lunch')[0].id, optionsFor(user, day, 'Dinner')[0].id)
  user.logs.push({ day, kind: 'Breakfast', value: 'apple-oats' })
  assert.equal(optionsFor(user, day, 'Breakfast')[0].id, 'apple-oats')
  p.allergies = ['Tree nuts']
  assert.ok(!optionsFor(user, day, 'Breakfast').some((r) => r.id === 'apple-oats'))
  assert.equal(validLog(user.profile, 'Breakfast', 'apple-oats'), false)
  p.diet = 'Vegan'
  p.cuisines = ['Indian']
  p.avoid = 'MINT, peanut'
  assert.deepEqual(
    eligible(p, 'Breakfast').map((r) => r.id),
    ['lemon-poha'],
  )
  p.avoid += ', carrot'
  assert.deepEqual(optionsFor(user, day, 'Breakfast'), [])
  p.meals = false
  assert.deepEqual(optionsFor(user, day, 'Dinner'), [])
})
test('all cuisine and diet options have meals, all allergen exclusions apply to swaps', () => {
  const p = { ...defaults(), meals: true }
  for (const cuisine of new Set(catalogue.map((r) => r.cuisine))) {
    for (const meal of ['Breakfast', 'Lunch', 'Dinner']) {
      const matches = eligible({ ...p, diet: 'Vegan', cuisines: [cuisine] }, meal)
      assert.ok(
        matches.length > 0 &&
          matches.every(
            (r) =>
              r.cuisine === cuisine &&
              !r.tags.some((tag) => ['Milk', 'Fish', 'Egg', 'Chicken'].includes(tag)),
          ),
      )
    }
  }
  const dishes = eligible({ ...p, halal: true }, 'Dinner')
  assert.ok(
    dishes
      .filter((r) => r.tags.includes('Chicken'))
      .every((r) => r.ingredients.join(' ').includes('halal-certified')),
  )
  for (const item of catalogue) {
    for (const tag of item.tags.filter((x) => x !== 'Chicken')) {
      assert.ok(
        !eligible({ ...p, allergies: [tag] }, item.breakfast ? 'Breakfast' : 'Lunch').some(
          (r) => r.id === item.id,
        ),
      )
    }
  }
})
test('prayer and fasting details require opt-in and complete valid local time', () => {
  const { profile } = fixture()
  const data = { time: '04:06', place: 'Masjid', jamaat: true, status: 'On time' }
  assert.equal(validLog(profile, 'Fajr', JSON.stringify(data)), false)
  profile.prefs.prayers = true
  assert.equal(validLog(profile, 'Fajr', JSON.stringify(data)), true)
  assert.equal(validLog(profile, 'Asr', JSON.stringify({ ...data, time: '24:00' })), false)
  assert.equal(validLog(profile, 'Asr', JSON.stringify({ ...data, place: 'secret' })), false)
  assert.equal(validLog(profile, 'zikr', '11'), false)
  assert.equal(validLog(profile, 'fast', 'Completed'), false)
  const p = { ...defaults(), fasting: true, fastDays: ['Mon', 'Thu'] }
  assert.equal(fastDay(day, p).planned, true)
  assert.equal(fastDay(dayOffset(day, 1), p).planned, false)
  p.fastDays = []
  p.whiteDays = true
  const a = Array.from({ length: 32 }, (_, i) => fastDay(dayOffset(day, i), p))
  const start = a.findIndex((x) => x.label.startsWith('13 ') || x.label.endsWith(' 13'))
  assert.ok(start >= 0)
  assert.ok(a.slice(start, start + 3).every((x) => x.planned))
  assert.equal(fastDay(dayOffset(day, start - 1), { ...p, hijriOffset: 1 }).planned, true)
})
test('missing smoking days stay unknown and daily corrections override imported totals', () => {
  const u = fixture()
  assert.equal(smokingCount(u, day), null)
  assert.equal(smokeStats(u, day, 7).average, null)
  u.entries = [entry('cigarettes', day, '3')]
  assert.equal(smokingCount(u, day), 3)
  u.logs = [{ day, kind: 'smoking', value: '0' }]
  const s = smokeStats(u, day, 7)
  assert.equal(s.days, 1)
  assert.equal(s.zero, 1)
  assert.equal(s.average, 0)
  assert.equal(validLog(u.profile, 'smoking', '-1'), false)
})
test('suggestions explain comparable logged days and do not change the goal', () => {
  const u = fixture()
  for (let i = 1; i <= 14; i++)
    u.logs.push({ day: dayOffset(day, -i), kind: 'smoking', value: i > 7 ? '1' : '2' })
  assert.match(advice(u, day).title, /More/)
  u.logs = u.logs.slice(0, 10)
  assert.equal(advice(u, day), null)
  u.checks = Array.from({ length: 14 }, (_, i) => ({
    day: dayOffset(day, -i - 1),
    task: 'Evening walk',
    amount: 20,
  }))
  assert.equal(advice(u, day).target, 125)
  assert.equal(u.profile.target, 120)
  u.logs.push({ kind: 'dismiss', day, value: 'keep' })
  assert.equal(advice(u, day), null)
})
test('timed walk stores real seconds and supports earlier check-in format', () => {
  const u = fixture()
  u.checks.push({ day, task: 'Evening walk', amount: 15 })
  assert.equal(weekOf(u, day).at(-1).value, 15)
  u.logs.push({ day, kind: 'walk-seconds', value: '90' })
  assert.equal(weekOf(u, day).at(-1).value, 1.5)
  assert.equal(formatTimer(90), '01:30')
  assert.equal(progress(u, day).xp, 10)
  u.entries.push(entry('walk_duration', day, '38'))
  assert.equal(weekOf(u, day).at(-1).value, 38)
})
