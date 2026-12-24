import { dayIn, routines, scheduled, validDay } from '#shared/health'
import type { InStatement } from '@libsql/client'
export default defineEventHandler(async (event) => {
  const { id, profile } = await account(event)
  const { day, task, amount, elapsed, previous, previousSeconds, planned } = (await readBody(event)) ?? {}
  const walk = task === 'Evening walk'
  if (
    !profile ||
    !routines.includes(task) ||
    task === 'Smoke-free' ||
    typeof day !== 'string' ||
    !validDay(day) ||
    day > dayIn(profile.zone) ||
    (day !== dayIn(profile.zone) && previous === undefined) ||
    !scheduled(profile, task, day) ||
    !Number.isInteger(amount) ||
    amount < 0 ||
    amount > (task === 'Hydration' ? 8 : 1) ||
    (elapsed !== undefined &&
      (!walk || amount !== 1 || !Number.isInteger(elapsed) || elapsed < 1 || elapsed > 86400))
  )
    badInput('Check your routine or refresh for a new day.')
  if (walk && planned !== undefined && planned !== (profile.eveningMinutes ?? 15))
    throw createError({ statusCode: 409, statusMessage: 'The planned duration changed.' })
  const db = await database()
  const key = [id, day, task]
  const duration = walk ? (profile.eveningMinutes ?? 15) : amount
  const guard = previous !== undefined
  if (
    guard &&
    (!Number.isInteger(previous) || (walk && previousSeconds !== null && typeof previousSeconds !== 'string'))
  )
    badInput('Check the previous record.')
  const compare = guard
    ? ' AND COALESCE((SELECT amount FROM miracker_checkins WHERE owner=? AND day=? AND task=?),0)=?' +
      (walk
        ? " AND (SELECT value FROM miracker_daily WHERE owner=? AND day=? AND kind='walk-seconds') IS ?"
        : '')
    : ''
  const args = guard ? [...key, previous, ...(walk ? [id, day, previousSeconds] : [])] : []
  const statements: InStatement[] = [
    amount
      ? {
          sql:
            'INSERT INTO miracker_checkins SELECT ?,?,?,? WHERE 1=1' +
            compare +
            ' ON CONFLICT(owner,day,task) DO UPDATE SET amount=excluded.amount',
          args: [...key, duration, ...args],
        }
      : {
          sql: 'DELETE FROM miracker_checkins WHERE owner=? AND day=? AND task=?' + compare,
          args: [...key, ...args],
        },
  ]
  if (walk)
    statements.push(
      elapsed === undefined
        ? {
            sql: "DELETE FROM miracker_daily WHERE owner=? AND day=? AND kind='walk-seconds' AND changes()=1",
            args: [id, day],
          }
        : {
            sql: "INSERT INTO miracker_daily SELECT ?,?,'walk-seconds',?,? WHERE changes()=1 ON CONFLICT(owner,day,kind) DO UPDATE SET value=excluded.value,updated=excluded.updated",
            args: [id, day, String(elapsed), Date.now()],
          },
    )
  const [saved] = await db.batch(statements, 'write')
  if (guard && !saved?.rowsAffected)
    throw createError({ statusCode: 409, statusMessage: 'Entry changed. Check the latest value and retry.' })
  return { ok: true }
})
