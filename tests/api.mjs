import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { request } from 'node:http'
import { start } from './support.mjs'
import { dayIn, entry, parseCSV } from '../shared/health.ts'

test('signup, onboarding, preview, import isolation, check-ins, logout and login', async (t) => {
  const api = await start(t)
  const signup = { email: 'New@example.test', password: 'Test.temporary.2026', action: 'signup' }
  await api('me', undefined, '', 401)
  await api('profile', {}, '', 401)
  await api('auth/google', { action: 'prepare' }, '', 503)
  await api('auth/email', signup, '', 403, { origin: 'https://elsewhere.example' })
  await api('auth/email', { ...signup, password: 'short' }, '', 400)
  const a = await api('auth/email', signup)
  assert.match(a.headers.get('set-cookie'), /HttpOnly/i)
  assert.match(a.headers.get('set-cookie'), /SameSite=Lax/i)
  const account = async (cookie) => (await api('me', undefined, cookie)).data
  const init = await account(a.cookie)
  assert.equal(init.email, 'new@example.test')
  assert.equal(init.profile, null)
  assert.equal(init.local, true)
  assert.deepEqual(init.entries, [])
  await api('auth/email', { ...signup, email: 'new@example.test' }, '', 409)
  const profile = { zone: 'UTC', goal: 'Move more', tracks: ['Morning walk', 'Hydration'], target: 130 }
  await api('entries', { rows: [entry('steps', dayIn('UTC'), '8')] }, a.cookie, 400)
  await api('profile', { ...profile, tracks: [] }, a.cookie, 400)
  await api('profile', profile, a.cookie)
  assert.deepEqual((await account(a.cookie)).profile, profile)
  const day = dayIn('UTC')
  const check = { day, task: 'Morning walk', amount: 1 }
  await api('check', { ...check, task: 'Dinner' }, a.cookie, 400)
  await api('check', check, a.cookie)
  await api('check', check, a.cookie)
  assert.deepEqual((await account(a.cookie)).checks, [check])
  await api('check', { ...check, amount: 0 }, a.cookie)
  assert.deepEqual((await account(a.cookie)).checks, [])
  const rows = parseCSV(await readFile('public/miracker-example.csv', 'utf8'), '2026-06-01').map((p) => p.row)
  await api('entries', { rows: [rows[0], { ...rows[1], unit: 'xxx' }] }, a.cookie, 400)
  assert.deepEqual((await account(a.cookie)).entries, [])
  const saved = await api('entries', { rows }, a.cookie)
  assert.equal(saved.data.added, rows.length)
  assert.equal((await api('entries', { rows }, a.cookie)).data.added, 0)
  assert.equal((await account(a.cookie)).batches.length, 1)
  const b = await api('auth/email', { ...signup, email: 'second@example.test' })
  assert.deepEqual((await account(b.cookie)).entries, [])
  assert.equal((await api('entries', { undo: saved.data.batch }, b.cookie)).data.removed, 0)
  assert.equal((await account(a.cookie)).entries.length, rows.length)
  await api('entries', { manual: true, rows: [entry('steps', day, '1024')] }, a.cookie)
  assert.equal((await api('entries', { undo: saved.data.batch }, a.cookie)).data.removed, rows.length)
  assert.equal((await account(a.cookie)).entries.length, 1)
  await api('auth/logout', {}, a.cookie)
  await api('me', undefined, a.cookie, 401)
  await api('auth/email', { ...signup, action: 'login', password: 'incorrect-password' }, '', 401)
  const login = await api('auth/email', { ...signup, action: 'login' })
  assert.notEqual(login.cookie, a.cookie)
  assert.equal((await account(login.cookie)).entries[0].value, '1024')
})
test('production rejects absent and unrelated database configuration', async (t) => {
  for (const config of [
    { MIRACKER_LOCAL: '0' },
    {
      MIRACKER_LOCAL: '0',
      NUXT_MIRACKER_DB_URL: 'libsql://unrelated.turso.io',
      NUXT_MIRACKER_DB_TOKEN: 'dummy',
    },
  ]) {
    const api = await start(t, config)
    await api('me', undefined, '', 503)
  }
})
test('Google requires a fresh challenge cookie, and a failed attempt consumes it', async (t) => {
  const api = await start(t, { NUXT_PUBLIC_GOOGLE_CLIENT_ID: 'client-for-local-tests' })
  const token = { credential: 'not-an-id-token' }
  await api('auth/google', token, '', 400)
  const challenge = await api('auth/google', { action: 'prepare' })
  assert.ok(challenge.data.nonce)
  // A failed verification must invalidate the nonce before a retry.
  await api('auth/google', token, challenge.cookie, 401)
  await api('auth/google', token, challenge.cookie, 400)
})

test('Valet approval is local, single use, and unavailable in production', async (t) => {
  const api = await start(t)
  const local = 'http://localhost:3000'
  const valet = 'https://miracker.test'
  // Send requests only to the disposable server, with the headers Valet would preserve.
  function send(origin, body, cookie = '') {
    return new Promise((resolve, reject) => {
      const data = JSON.stringify(body)
      const headers = {
        host: new URL(origin).host,
        origin,
        cookie,
        'x-miracker': '1',
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(data),
      }
      const req = request(api.origin + '/api/auth/valet', { method: 'POST', headers }, (res) => {
        let json = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => (json += chunk))
        res.on('end', () =>
          resolve({ status: res.statusCode, cookie: res.headers['set-cookie']?.at(-1), json }),
        )
      })
      req.on('error', reject)
      req.end(data)
    })
  }
  const approve = { action: 'approve' }
  if (process.env.MIRACKER_TEST_DEV !== '1') {
    assert.equal((await send(local, approve)).status, 404)
    return
  }
  assert.equal((await send(local, approve)).status, 401)
  const email = 'valet@example.test'
  const { cookie } = await api('auth/email', { email, action: 'signup', password: 'Test.temporary.2026' })
  assert.equal((await send(valet, approve, cookie)).status, 403)
  const issue = async () => {
    const response = await send(local, approve, cookie)
    assert.equal(response.status, 200)
    return { action: 'redeem', code: JSON.parse(response.json).code }
  }
  const grant = await issue()
  assert.equal((await send(local, grant)).status, 403)
  const result = await send(valet, grant)
  assert.equal(result.status, 200)
  assert.match(result.cookie, /Secure/i)
  assert.match(result.cookie, /HttpOnly/i)
  const otherCookie = result.cookie.split(';')[0]
  assert.notEqual(cookie, otherCookie)
  assert.equal((await api('me', undefined, otherCookie)).data.email, email)
  assert.equal((await send(valet, grant)).status, 400)
  const stale = await issue()
  await api('auth/logout', {}, cookie)
  assert.equal((await send(valet, stale)).status, 400)
})

test('customized routine, opt-in logs, corrections and account isolation', async (t) => {
  const api = await start(t)
  const { defaults } = await import('../shared/preferences.ts')
  const auth = { action: 'signup', email: 'daily@example.test', password: 'Test.temporary.2026' }
  const { cookie } = await api('auth/email', auth)
  const second = await api('auth/email', { ...auth, email: 'daily-other@example.test' })
  const me = async () => (await api('me', undefined, cookie)).data
  const day = dayIn('UTC')
  const base = {
    zone: 'UTC',
    goal: 'Move more',
    tracks: ['Breakfast', 'Smoke-free', 'Evening walk'],
    target: 90,
    eveningMinutes: 12,
  }
  const prefs = {
    ...defaults(),
    prayers: true,
    fasting: true,
    zikr: true,
    meals: true,
    allergies: ['Milk'],
    bmi: true,
  }
  const log = (kind, value, previous = null, expected = 200) =>
    api('daily', { day, kind, value, previous }, cookie, expected)
  await api('profile', base, cookie)
  await log('fast', 'Completed', null, 400)
  await api('profile', { ...base, prefs: { ...prefs, allergies: ['unknown'] } }, cookie, 400)
  await api(
    'profile',
    { ...base, previous: base, confirmed: true, prefs, measurements: { height: '175', weight: '74' } },
    cookie,
  )
  assert.equal((await me()).entries.length, 2)
  assert.deepEqual((await me()).profile.prefs, prefs)
  await api(
    'profile',
    {
      ...base,
      previous: (await me()).profile,
      confirmed: true,
      target: 12,
      prefs,
      measurements: { height: '150' },
    },
    cookie,
    400,
  )
  assert.equal((await me()).profile.target, 90)
  await api('goal', { confirmed: true, previous: 90, target: 95 }, cookie)
  assert.deepEqual((await me()).profile.prefs, prefs)
  assert.equal((await me()).profile.target, 95)
  await api('goal', { confirmed: true, previous: 90, target: 98 }, cookie, 409)
  await api('goal', { confirmed: true, previous: 95, target: 0 }, cookie, 400)
  await log('Breakfast', 'apple-oats', null, 400)
  await log('Breakfast', 'lemon-poha')
  await log('Asr', JSON.stringify({ time: '15:45', place: 'Home', status: 'Qaza', jamaat: false }))
  await log('fast', 'Fasting')
  await log('zikr', '55')
  await log('smoking', '0')
  assert.equal((await me()).checks[0].task, 'Smoke-free')
  await log('smoking', '2', null, 409)
  assert.equal((await me()).checks[0].task, 'Smoke-free')
  await log('smoking', '1', '0')
  assert.equal((await me()).checks.length, 0)
  await log('trigger', 'Boredom')
  await log('smoking', '0', '1')
  assert.ok(!(await me()).logs.some((r) => r.kind === 'trigger'))
  await log('smoking', '', '0')
  assert.equal((await me()).checks.length, 0)
  const check = { day, task: 'Evening walk', amount: 1, elapsed: 63 }
  await api('check', { ...check, elapsed: 0 }, cookie, 400)
  await api('check', check, cookie)
  await api('check', check, cookie)
  assert.equal((await me()).checks.length, 1)
  assert.equal((await me()).logs.find((r) => r.kind === 'walk-seconds').value, '63')
  await api('check', { day, task: 'Evening walk', amount: 0 }, cookie)
  assert.ok(!(await me()).logs.some((r) => r.kind === 'walk-seconds'))
  assert.deepEqual((await api('me', undefined, second.cookie)).data.logs, [])
  await api(
    'profile',
    { ...base, previous: (await me()).profile, confirmed: true, prefs: { ...prefs, prayers: false } },
    cookie,
  )
  await log('Asr', '', null, 400)
})

test('only confirmed schedule edits and consistency reviews apply, including offline walks', async (t) => {
  const { dayOffset } = await import('../shared/health.ts')
  const api = await start(t)
  const { cookie } = await api('auth/email', {
    action: 'signup',
    email: 'plan@example.test',
    password: 'Test.temporary.2026',
  })
  const me = async () => (await api('me', undefined, cookie)).data
  const day = dayIn('UTC')
  const p = { zone: 'UTC', goal: 'Move more', tracks: ['Evening walk'], target: 100, eveningMinutes: 10 }
  await api('profile', p, cookie)
  const proposal = { day, choice: { action: 'strength', weekday: 'Tue' }, confirmed: true, previous: p }
  await api('exercise', proposal, cookie, 409)
  await api('profile', { ...p, previous: p, target: 400 }, cookie, 409)
  await api('profile', { ...p, confirmed: true, previous: { ...p, target: 5 }, target: 400 }, cookie, 409)
  await api('goal', { previous: 100, target: 400 }, cookie, 400)
  const check = {
    task: 'Evening walk',
    day: dayOffset(day, -1),
    amount: 1,
    previous: 0,
    previousSeconds: null,
    planned: 10,
    elapsed: 600,
  }
  await api('check', check, cookie, 409, { 'x-miracker-owner': 'wrong-owner' })
  for (let i = 1; i <= 14; i++) await api('check', { ...check, day: dayOffset(day, -i) }, cookie)
  await api('check', { ...check, elapsed: 42 }, cookie, 409)
  assert.equal((await me()).logs.find((l) => l.kind === 'walk-seconds').value, '600')
  await api('exercise', { ...proposal, confirmed: false }, cookie, 400)
  assert.deepEqual((await me()).profile, p)
  await api('exercise', proposal, cookie)
  const user = await me()
  assert.deepEqual(user.profile.strengthDays, ['Tue'])
  assert.equal(user.profile.target, 100)
  assert.equal(user.logs.filter((l) => l.kind === 'exercise-review').length, 1)
  await api('exercise', { ...proposal, previous: user.profile }, cookie, 409)
})
test('doses keep a scheduled day, reject duplicate records and require an active slot', async (t) => {
  const { dayOffset, weekdays } = await import('../shared/health.ts')
  const api = await start(t)
  const { cookie } = await api('auth/email', {
    action: 'signup',
    email: 'log@example.test',
    password: 'Test.temporary.2026',
  })
  const day = dayOffset(dayIn('UTC'), -2)
  const med = {
    id: 'testslot1',
    days: weekdays,
    name: 'Example',
    dose: 'See label',
    time: '21:00',
    start: day,
    end: '',
  }
  const base = { zone: 'UTC', goal: 'Move more', target: 110, tracks: ['Morning walk'], medicines: [med] }
  await api('profile', { ...base, medicines: [med, { ...med, id: 'testslot2' }] }, cookie, 400)
  await api('profile', base, cookie)
  const dose = {
    name: med.name,
    dose: med.dose,
    scheduled: med.time,
    zone: 'UTC',
    status: 'Taken',
    actual: dayOffset(day, 1) + 'T01:30',
  }
  const body = { day, kind: 'dose:' + med.id, previous: null, value: JSON.stringify(dose) }
  await api('daily', { ...body, kind: 'dose:nosuchid' }, cookie, 400)
  await api(
    'daily',
    { ...body, value: JSON.stringify({ ...dose, actual: dayOffset(day, 2) + 'T01:30' }) },
    cookie,
    400,
  )
  await api('daily', body, cookie)
  await api('daily', body, cookie, 409)
  const user = (await api('me', undefined, cookie)).data
  assert.equal(user.logs.length, 1)
  assert.equal(user.checks.length, 0)
  assert.equal(user.logs[0].value, body.value)
  await api('profile', { ...base, medicines: [], previous: user.profile, confirmed: true }, cookie)
  assert.equal((await api('me', undefined, cookie)).data.logs.length, 1)
})
test('push settings are authenticated and validate the provider without sending any notifications', async (t) => {
  const api = await start(t)
  await api('push/key', undefined, '', 401)
  const { cookie } = await api('auth/email', {
    action: 'signup',
    email: 'push@example.test',
    password: 'Test.temporary.2026',
  })
  const key = (await api('push/key', undefined, cookie)).data
  assert.deepEqual(Object.keys(key), ['key'])
  assert.equal(key.key.length, 87)
  assert.deepEqual((await api('push/key', undefined, cookie)).data, key)
  await api(
    'push/device',
    { action: 'enable', subscription: { endpoint: 'https://example.invalid' } },
    cookie,
    400,
  )
  await api('push/dispatch', {}, cookie, 403)
  assert.equal((await api('push/device', { action: 'disable' }, cookie)).data.enabled, false)
})
