import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { start } from './support.mjs'
import { dayIn, dayOffset } from '../shared/health.ts'

// Only use an ephemeral Chrome context and a server running in a fresh local folder.
async function fixture(t) {
  const api = await start(t)
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  t.after(() => browser.close())
  const context = await browser.newContext({ timezoneId: 'UTC', viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(5500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  t.after(() => assert.deepEqual(errors, []))
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
  const click = async (name) => button(name).click()
  const field = (name) =>
    ['Status', 'Strength day'].includes(name)
      ? page.getByRole('combobox', { name, exact: true })
      : page.getByLabel(name, { exact: true })
  const text = (name) =>
    page
      .getByText(name, { exact: typeof name === 'string' })
      .first()
      .waitFor({ state: 'visible' })
  return { api, context, page, button, click, field, text }
}
test('Chrome mobile · review, medication, reminders, offline reload, reconnect, conflict and sign out', async (t) => {
  const { api, context, page, button, click, field, text } = await fixture(t)
  await page.goto(api.origin)
  await page.getByRole('link', { name: 'Get started' }).click()
  await field('Email address').fill('screen@example.test')
  await page.getByPlaceholder('At least 12 characters').fill('Example-temporary.342')
  await click('Create account')
  await text('Set your routine')
  await field('Cigarette counter').check()
  await page.getByText(/^Medications ·/).click()
  await click(/Add medication/)
  await field('Medicine name').fill('Example medicine')
  await field('Prescribed dose or instructions').fill('Test label')
  await field('Scheduled time').fill('20:00')
  await click('Add reminder at dose time')
  await click(/Review routine/)
  await text('Medication schedule')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (process.env.MIRACKER_SHOTS) await page.screenshot({ path: '/private/tmp/mi-routine-screen.png' })
  const cookie = async () => {
    const c = (await context.cookies()).find((c) => c.name === 'miracker_session')
    return c.name + '=' + c.value
  }
  const session = await cookie()
  const me = async () => (await api('me', undefined, session)).data
  assert.equal((await me()).profile, null)
  await click('Back to edit')
  await click(/Review routine/)
  await click('Approve routine')
  await click(/Skip for now/)
  await text('Daily routine')
  assert.equal((await me()).profile.alerts.items.length, 1)
  await click('Not now')
  await page.reload()
  await text('Daily routine')
  assert.equal(await page.getByRole('complementary', { name: 'Routine notifications' }).count(), 0)
  await click('Customize')
  // An isolated context exercises permission and device fallback, with no real push or OS notifications.
  await context.grantPermissions(['notifications'], { origin: api.origin })

  await page.evaluate(() => {
    Object.defineProperty(ServiceWorkerRegistration.prototype, 'pushManager', { get: () => undefined })
    ServiceWorkerRegistration.prototype.showNotification = async function (title, options) {
      document.documentElement.dataset.testNotification = title + ' ' + options.body
    }
  })
  await click('Enable notifications')
  await text('While Miracker is open')
  await click('Send test notification')
  await text('Test sent to this browser.')
  assert.match(await page.locator('html').getAttribute('data-test-notification'), /Miracker Test reminder/)
  await click('Turn off')
  await click('Enable offline')
  await text('Ready for offline use.')
  await click('Cancel')
  await text('Daily routine')
  await context.setOffline(true)
  await text(/Offline/)
  await click('Morning walk')
  await text(/1 pending/)
  await click('Add a small cigarette')
  await text(/2 pending/)
  await click(/Example medicine/)
  await text('Dose record')
  await field('Status').selectOption('Taken')
  await click('Save record')
  await text(/3 pending/)
  await click('Health')
  await click(/Add reading/)
  await field('Value (kg)').fill('70')
  await click('Save reading')
  await text(/4 pending/)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await text('Daily routine')
  await text(/4 pending/)
  assert.equal(await button('Morning walk').getAttribute('aria-pressed'), 'true')
  assert.ok(await button(/Example medicine.*Taken/).count())
  assert.equal((await me()).logs.length, 0)
  await api('daily', { day: dayIn('UTC'), kind: 'smoking', value: '3', previous: null }, session)
  await context.setOffline(false)
  await text(/Review a conflicting entry/)
  await click('Review')
  await text('Saved online')
  await click('Keep online')
  await page.locator('.sync-banner').waitFor({ state: 'detached' })
  await page.reload()
  await text('Daily routine')
  const result = await me()
  assert.ok(result.checks.some((c) => c.task === 'Morning walk'))
  assert.equal(result.logs.find((l) => l.kind === 'smoking').value, '3')
  assert.equal(result.logs.filter((l) => l.kind.startsWith('dose:')).length, 1)
  assert.equal(result.entries[0].value, '70')
  const privateUrls = await page.evaluate(async () => {
    const keys = await caches.keys()
    const entries = await Promise.all(
      keys.map(async (k) => (await (await caches.open(k)).keys()).map((req) => req.url)),
    )
    return entries.flat().filter((u) => u.includes('/api/'))
  })
  assert.deepEqual(privateUrls, [])
  await click('Customize')
  await field('Walking minutes per week').fill('140')
  await click('Review changes')
  await text('→ 140 min')
  assert.equal((await me()).profile.target, 120)
  await click('Approve changes')
  await text('Daily routine')
  assert.equal((await me()).profile.target, 140)
  await click('Customize')
  await click('Sign out')
  await page.getByRole('link', { name: 'Get started' }).waitFor()
  assert.equal(await page.evaluate(() => localStorage.getItem('miracker:trusted')), null)
})
test('Today asks on click, explains blocked permission and leaves the schedule unchanged', async (t) => {
  const { api, context, page, click, text } = await fixture(t)
  const { cookie } = await api('auth/email', {
    action: 'signup',
    email: 'reminder@example.test',
    password: 'Example-temporary.342',
  })
  await context.addCookies([{ name: 'miracker_session', value: cookie.split('=')[1], url: api.origin }])
  await api('profile', { zone: 'UTC', goal: 'Move more', tracks: ['Morning walk'], target: 70 }, cookie)
  const before = (await api('me', undefined, cookie)).data.profile
  await page.addInitScript(() => {
    window.testPermission = 'default'
    window.testRequests = []
    Object.defineProperty(Notification, 'permission', { get: () => window.testPermission })
    Notification.requestPermission = async () => {
      window.testRequests.push(navigator.userActivation.isActive)
      window.testPermission = 'denied'
      return window.testPermission
    }
    Object.defineProperty(ServiceWorkerRegistration.prototype, 'pushManager', { get: () => undefined })
  })
  await page.goto(api.origin)
  await text('Get routine reminders on this device?')
  assert.deepEqual(await page.evaluate(() => window.testRequests), [])
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click('Enable notifications')
  await text('Notifications are blocked')
  await click('Check permission')
  assert.deepEqual(await page.evaluate(() => window.testRequests), [true])
  await page.evaluate(() => {
    window.testPermission = 'granted'
    window.dispatchEvent(new Event('focus'))
  })
  await click('Enable notifications')
  await text('Reminders work while Miracker is open')
  await click('Reminder schedule')
  await text('Reminder schedule · 0')
  assert.deepEqual((await api('me', undefined, cookie)).data.profile, before)
})
test('Chrome desktop · two consistent weeks unlock approval without auto-changing the schedule', async (t) => {
  const { api, context, page, click, text, field } = await fixture(t)
  const { cookie } = await api('auth/email', {
    action: 'signup',
    email: 'strength@example.test',
    password: 'Example-temporary.342',
  })
  await context.addCookies([{ name: 'miracker_session', value: cookie.split('=')[1], url: api.origin }])
  const day = dayIn('UTC')
  await api(
    'profile',
    { zone: 'UTC', goal: 'Move more', tracks: ['Evening walk'], eveningMinutes: 10, target: 70 },
    cookie,
  )
  for (let i = 1; i <= 14; i++)
    await api(
      'check',
      {
        task: 'Evening walk',
        day: dayOffset(day, -i),
        amount: 1,
        previous: 0,
        previousSeconds: null,
        planned: 10,
      },
      cookie,
    )
  await page.setViewportSize({ width: 1280, height: 860 })
  await page.goto(api.origin)
  await click('Review options')
  await text('Review your routine')
  if (process.env.MIRACKER_SHOTS) await page.screenshot({ path: '/private/tmp/mi-exercise-screen.png' })
  await field('Strength day').selectOption('Thu')
  await click('Cancel')
  const me = async () => (await api('me', undefined, cookie)).data
  assert.equal((await me()).profile.strengthDays, undefined)
  await click('Review options')
  await text('Review your routine')
  await field('Strength day').selectOption('Thu')
  await click('Approve change')
  await click('Progress')
  await text('Review history')
  assert.deepEqual((await me()).profile.strengthDays, ['Thu'])
  assert.equal((await me()).profile.target, 70)
})

test('Chrome delivers a simulated push to Miracker after the app tab closes', async (t) => {
  const { api, context, page } = await fixture(t)
  await context.grantPermissions(['notifications'], { origin: api.origin })
  // Keep DevTools attached to about:blank, outside the Miracker service worker's scope.
  const observer = await context.newPage()
  const cdp = await context.newCDPSession(observer)
  const scope = api.origin + '/'
  let registrationId
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
    registrationId = registrations.find((r) => r.scopeURL === scope)?.registrationId ?? registrationId
  })
  await cdp.send('ServiceWorker.enable')
  await page.goto(scope + 'mark.svg')
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/miracker-sw.js', { scope: '/' })
    await navigator.serviceWorker.ready
  })
  const worker = context.serviceWorkers().find((w) => w.url() === scope + 'miracker-sw.js')
  assert.ok(worker)
  // Capture the call in this disposable profile, without sending any system alert.
  await worker.evaluate(() => {
    self.registration.showNotification = async (title, options) => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      self.testNotification = { title, body: options.body, tag: options.tag, tabs: clients.length }
    }
  })
  await page.close()
  assert.equal(context.pages().length, 1)
  assert.equal(observer.url(), 'about:blank')
  assert.ok(registrationId)
  await cdp.send('ServiceWorker.deliverPushMessage', {
    origin: api.origin,
    registrationId,
    data: JSON.stringify({ stamp: 'test' }),
  })
  const result = await worker.evaluate(async () => {
    for (let i = 0; i < 60 && !self.testNotification; i++) await new Promise((r) => setTimeout(r, 50))
    return self.testNotification
  })
  assert.deepEqual(result, {
    title: 'Miracker',
    body: 'Open your daily routine to check in.',
    tag: 'miracker-test',
    tabs: 0,
  })
})

test('Public pages, interactive preview and private support work without signing in', async (t) => {
  const { api, page, click, text, field } = await fixture(t)
  for (const [path, title] of [
    ['/privacy', 'Privacy policy'],
    ['/terms', 'Terms of service'],
    ['/support', 'Contact support'],
  ]) {
    const html = await (await fetch(api.origin + path)).text()
    assert.ok(html.includes('<h1>' + title + '</h1>'))
  }
  await page.goto(api.origin)
  await click('Health')
  await text('Latest readings')
  await click('Progress')
  await click(/Mon 10 minutes/)
  await text('10 min')
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await text('Welcome back')
  await page.getByRole('link', { name: 'Support', exact: true }).click()
  await field('Reply email').fill('private@example.test')
  await page.locator('textarea').fill('Please help with my account.')
  const sent = page.waitForResponse((r) => r.url() === api.origin + '/api/support')
  await click('Send message')
  const response = await sent
  assert.equal(response.status(), 201)
  assert.deepEqual(Object.keys(await response.json()), ['id'])
  await text('We received your request.')
  await api('support', { email: 'bad', message: 'invalid', topic: 'Other' }, '', 400)
  const inbox = await fetch(api.origin + '/api/support')
  assert.ok(!(await inbox.text()).includes('private@example.test'))
})

test('Chrome mobile · sized cigarettes, spending and persistent sleep timer', async (t) => {
  const { api, context, page, click, text, field, button } = await fixture(t)
  const { cookie } = await api('auth/email', {
    action: 'signup',
    email: 'sleep@example.test',
    password: 'Example-temporary.342',
  })
  await context.addCookies([{ name: 'miracker_session', value: cookie.split('=')[1], url: api.origin }])
  await api('profile', { zone: 'UTC', goal: 'Improve sleep', tracks: ['Smoke-free'], target: 70 }, cookie)
  await page.goto(api.origin)
  await text('Daily routine')
  if (await button('Not now').isVisible()) await click('Not now')
  await click('Set prices')
  await field('Small price (₹)').fill('10.50')
  await field('Large price (₹)').fill('18')
  await click('Save prices')
  await text('Edit prices')
  await click('Add a small cigarette')
  await text('₹10.50 spent')
  await click('Add a large cigarette')
  await text('₹28.50 spent')
  await click('Going to bed')
  await text('I woke up')
  await page.reload()
  await click('I woke up')
  await text(/Last session/)
  await click('Progress')
  await text('₹28.50')
  await text('1 / 1 / 0')
  await text(/Average per logged day.*<1 min/)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
})

test('Report preview, JSON and text downloads and print isolation', async (t) => {
  const { api, context, page, click, text } = await fixture(t)
  const { cookie } = await api('auth/email', {
    action: 'signup',
    email: 'export@example.test',
    password: 'Example-temporary.342',
  })
  await context.addCookies([{ name: 'miracker_session', value: cookie.split('=')[1], url: api.origin }])
  await api('profile', { zone: 'UTC', goal: 'Improve sleep', tracks: ['Smoke-free'], target: 70 }, cookie)
  const day = dayIn('UTC')
  for (const [kind, value] of [
    ['prices', '1050:1800'],
    ['smoking', '1:1:0'],
  ])
    await api('daily', { kind, value, day, previous: null }, cookie)
  await page.goto(api.origin)
  await text('Daily routine')
  await click('Progress')
  await click('Generate report')
  await page.locator('dialog summary').click()
  const download = async (name) => {
    const [file] = await Promise.all([page.waitForEvent('download'), click(name)])
    const { readFile } = await import('node:fs/promises')
    return readFile(await file.path(), 'utf8')
  }
  const json = await download('Download JSON')
  assert.equal(JSON.parse(json).summary.knownSpendINR, 28.5)
  assert.equal(await page.locator('dialog pre').textContent(), json)
  assert.ok(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.getByLabel('File format').selectOption('txt')
  await page.getByLabel('Cigarettes & spending').uncheck()
  const txt = await download('Download TXT')
  assert.doesNotMatch(txt, /28.5|Smoke-free|export@example/)
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('#miracker-print').innerText(), txt)
  assert.equal(await page.locator('main').isVisible(), false)
  assert.ok((await page.pdf()).length > 3000)
})
