import * as webPush from 'web-push'
import type { PushSubscription } from 'web-push'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { dueReminders, localStamp } from '#shared/routine'
import type { Profile } from '#shared/health'
const keyfile = resolve('data', 'web-push.json')
const local = () => !process.env.NETLIFY && (import.meta.dev || process.env.MIRACKER_LOCAL === '1')
export function pushKeys(create = false) {
  const { vapidSubject: subject, vapidPublic: publicKey, vapidPrivate: privateKey } = useRuntimeConfig()
  if (subject && publicKey && privateKey) return { subject, publicKey, privateKey }
  if (!local() || subject || publicKey || privateKey) return null
  if (!existsSync(keyfile)) {
    if (!create) return null
    mkdirSync(resolve('data'), { mode: 0o700, recursive: true })
    writeFileSync(keyfile, JSON.stringify(webPush.generateVAPIDKeys()), { flag: 'wx', mode: 0o600 })
  }
  const pair = JSON.parse(readFileSync(keyfile, 'utf8')) as webPush.VapidKeys
  return { ...pair, subject: 'https://localhost:3000/' }
}
export function allowedSubscription(sub: PushSubscription) {
  try {
    if (typeof sub?.endpoint !== 'string' || sub.endpoint.length > 2048) return false
    const url = new URL(sub.endpoint)
    const allowed = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']
    if (
      url.protocol !== 'https:' ||
      url.port ||
      url.username ||
      url.password ||
      url.hash ||
      url.pathname === '/' ||
      !(
        allowed.includes(url.hostname) ||
        url.hostname.endsWith('.push.apple.com') ||
        url.hostname.endsWith('.notify.windows.com')
      )
    )
      return false
    return /^[A-Za-z0-9_-]{22}$/.test(sub.keys.auth) && /^[A-Za-z0-9_-]{87}$/.test(sub.keys.p256dh)
  } catch {
    return false
  }
}
// A minute is claimed once per browser. No names, doses or task titles are sent.
export async function dispatchReminders(now = new Date()) {
  const keys = pushKeys()
  if (!keys) return
  const db = await database()
  const rows = await db.execute({
    sql: 'SELECT p.endpoint,p.owner,p.subscription,p.last_sent,u.profile FROM miracker_push p JOIN miracker_sessions s ON p.session=s.token_hash AND s.owner=p.owner JOIN miracker_users u ON p.owner=u.id WHERE s.expires>? AND u.profile IS NOT NULL',
    args: [+now],
  })
  for (const r of rows.rows) {
    const profile = JSON.parse(String(r.profile)) as Profile
    if (!profile.alerts?.items.length) continue
    const stamp = localStamp(profile.zone, now)
    if (r.last_sent === stamp || !profile.alerts.items.some((item) => item.time === stamp.slice(11))) continue
    const day = stamp.slice(0, 10),
      args = [r.owner!, day]
    const [checks, logs] = await db.batch(
      [
        { sql: 'SELECT task,amount FROM miracker_checkins WHERE owner=? AND day=?', args },
        { sql: 'SELECT kind FROM miracker_daily WHERE owner=? AND day=?', args },
      ],
      'read',
    )
    const user = {
      profile,
      checks: checks!.rows.map((c) => ({ task: String(c.task), amount: Number(c.amount), day })),
      logs: logs!.rows.map((l) => ({ kind: String(l.kind), day, updated: 0, value: '' })),
    }
    if (!dueReminders(user, stamp).length) continue
    const sub = JSON.parse(String(r.subscription))
    if (!allowedSubscription(sub)) continue
    const claim = await db.execute({
      sql: 'UPDATE miracker_push SET last_sent=? WHERE endpoint=? AND owner=? AND last_sent IS NOT ?',
      args: [stamp, r.endpoint!, r.owner!, stamp],
    })
    if (!claim.rowsAffected) continue
    try {
      await webPush.sendNotification(sub, JSON.stringify({ stamp }), {
        vapidDetails: keys,
        TTL: 90,
        timeout: 8000,
        urgency: 'normal',
      })
    } catch (e) {
      const code = (e as { statusCode: number }).statusCode
      if (code === 404 || code === 410)
        await db.execute({
          sql: 'DELETE FROM miracker_push WHERE endpoint=? AND owner=?',
          args: [r.endpoint!, r.owner!],
        })
      else console.warn('A scheduled notification could not be delivered.', code || 'network')
    }
  }
}
