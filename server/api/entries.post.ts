import { randomUUID } from 'node:crypto'
import { asEntry, dayIn, maxRows, problem, keyFor, type Entry } from '#shared/health'
export default defineEventHandler(async (event) => {
  const { id, profile } = await account(event)
  const db = await database()
  const body = await readBody(event)
  if (body?.undo && typeof body.undo === 'string') {
    const result = await db.execute({
      sql: 'DELETE FROM miracker_entries WHERE owner=? AND batch=?',
      args: [id, body.undo],
    })
    return { removed: result.rowsAffected }
  }
  if (!Array.isArray(body?.rows) || !body.rows.length || body.rows.length > maxRows)
    badInput('Choose 1 to 500 rows.')
  if (body.manual && body.rows.length !== 1) badInput('Enter one measurement at a time.')
  if (!profile) badInput('Set up your routine before adding entries.')
  const today = dayIn(profile.zone)
  const batch = randomUUID(),
    now = Date.now()
  const inserts = (body.rows as unknown[]).map((raw) => {
    let row: Entry
    try {
      row = asEntry(raw)
    } catch {
      badInput('Incomplete entry.')
    }
    const issue = problem(row, today)
    if (issue) badInput(issue)
    return {
      sql: 'INSERT INTO miracker_entries(owner,entry_key,record,batch,created) VALUES(?,?,?,?,?) ON CONFLICT(owner,entry_key) DO NOTHING',
      args: [id, keyFor(row), JSON.stringify(row), body.manual ? null : batch, now],
    }
  })
  const results = await db.batch(inserts, 'write')
  const added = results.reduce((n, r) => n + r.rowsAffected, 0)
  return { batch, added, skipped: inserts.length - added }
})
