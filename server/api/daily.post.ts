import { doseIssue } from '#shared/routine'
import { validLog } from '#shared/daily'
import { validDay, dayIn } from '#shared/health'
import type { InStatement } from '@libsql/client'
export default defineEventHandler(async (event) => {
  const { id, profile } = await account(event)
  const { day, kind, value, previous } = (await readBody(event)) ?? {}
  if (
    !profile ||
    typeof day !== 'string' ||
    !validDay(day) ||
    day > dayIn(profile.zone) ||
    typeof kind !== 'string' ||
    typeof value !== 'string' ||
    (kind.startsWith('dose:') ? !!doseIssue(profile, day, kind, value) : !validLog(profile, kind, value)) ||
    (previous !== null && typeof previous !== 'string')
  )
    badInput('Check the date and the selected tracker.')
  const db = await database()
  // Compare and write in a single statement. Two open tabs cannot silently
  // replace each other's count. Related writes run in the same transaction.
  const records: InStatement[] = [
    value === ''
      ? {
          sql: 'DELETE FROM miracker_daily WHERE owner=? AND day=? AND kind=? AND value=?',
          args: [id, day, kind, previous],
        }
      : previous === null
        ? {
            sql: 'INSERT INTO miracker_daily(owner,day,kind,value,updated) VALUES(?,?,?,?,?) ON CONFLICT(owner,day,kind) DO NOTHING',
            args: [id, day, kind, value, Date.now()],
          }
        : {
            sql: 'UPDATE miracker_daily SET value=?,updated=? WHERE owner=? AND day=? AND kind=? AND value=?',
            args: [value, Date.now(), id, day, kind, previous],
          },
  ]
  if (kind.startsWith('sleep:')) {
    const start = Number(kind.slice(6))
    if (value === 'running') {
      if (previous !== null || day !== dayIn(profile!.zone, new Date(start))) badInput('Check the bedtime.')
      // Serialize starts across devices, including ones on opposite sides of midnight.
      records[0] = {
        sql: "INSERT OR IGNORE INTO miracker_daily(owner,day,kind,value,updated) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM miracker_daily WHERE owner=? AND kind LIKE 'sleep:%' AND value='running')",
        args: [id, day, kind, value, Date.now(), id],
      }
    } else if (previous !== 'running') badInput('Start a sleep session first.')
  }
  if (kind === 'smoking') {
    // Derive the check and trigger cleanup from the actual stored count,
    // even when a stale request loses the race.
    const saved = "(SELECT value FROM miracker_daily WHERE owner=? AND day=? AND kind='smoking')"
    records.push(
      {
        sql: "INSERT OR IGNORE INTO miracker_checkins SELECT ?,?,'Smoke-free',1 WHERE " + saved + "='0'",
        args: [id, day, id, day],
      },
      {
        sql:
          "DELETE FROM miracker_checkins WHERE owner=? AND day=? AND task='Smoke-free' AND " +
          saved +
          " IS NOT '0'",
        args: [id, day, id, day],
      },
      {
        sql:
          "DELETE FROM miracker_daily WHERE owner=? AND day=? AND kind='trigger' AND COALESCE(" +
          saved +
          ",'0')='0'",
        args: [id, day, id, day],
      },
    )
  }
  const [result] = await db.batch(records, 'write')
  if (!result?.rowsAffected)
    throw createError({
      statusCode: 409,
      statusMessage: 'This log changed. Check the refreshed value and retry.',
    })
  return { ok: true }
})
