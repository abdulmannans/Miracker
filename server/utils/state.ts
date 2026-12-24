import type { Account } from '#shared/health'
export async function accountState(
  event: import('h3').H3Event,
  auth?: Awaited<ReturnType<typeof account>>,
): Promise<Account> {
  const { id, email, profile } = auth ?? (await account(event))
  const db = await database()
  const [logs, entries, checks, batches] = await db.batch(
    [
      {
        sql: 'SELECT day,kind,value,updated FROM miracker_daily WHERE owner=? ORDER BY day DESC',
        args: [id],
      },
      { sql: 'SELECT record FROM miracker_entries WHERE owner=? ORDER BY created DESC', args: [id] },
      { sql: 'SELECT day,task,amount FROM miracker_checkins WHERE owner=? ORDER BY day DESC', args: [id] },
      {
        sql: 'SELECT batch, MAX(created) AS created,COUNT(*) AS count FROM miracker_entries WHERE owner=? AND batch IS NOT NULL GROUP BY batch ORDER BY created DESC',
        args: [id],
      },
    ],
    'read',
  )
  return {
    scope: id,
    logs: logs!.rows.map((r) => ({
      day: String(r.day),
      kind: String(r.kind),
      value: String(r.value),
      updated: Number(r.updated),
    })),
    email,
    profile,
    local: isLocal(),
    entries: entries!.rows.map((r) => JSON.parse(String(r.record))),
    checks: checks!.rows.map((r) => ({ day: String(r.day), task: String(r.task), amount: Number(r.amount) })),
    batches: batches!.rows.map((r) => ({
      id: String(r.batch),
      created: Number(r.created),
      count: Number(r.count),
    })),
  }
}
