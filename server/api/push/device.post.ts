export default defineEventHandler(async (event) => {
  const { id } = await account(event)
  const db = await database()
  const { action, subscription } = (await readBody(event)) ?? {}
  const session = sessionKey(event)
  if (action === 'disable') {
    await db.execute({ sql: 'DELETE FROM miracker_push WHERE owner=? AND session=?', args: [id, session] })
    return { enabled: false }
  }
  if (action === 'status') {
    const device = await db.execute({
      sql: 'SELECT 1 FROM miracker_push WHERE session=? AND owner=? AND endpoint=?',
      args: [session, id, String(subscription?.endpoint ?? '')],
    })
    return { enabled: !!device.rows.length }
  }
  if (action !== 'enable' || !allowedSubscription(subscription) || !pushKeys())
    badInput('This push subscription is unavailable.')
  const {
    endpoint,
    keys: { auth, p256dh },
  } = subscription
  await db.batch(
    [
      { sql: 'DELETE FROM miracker_push WHERE session=?', args: [session] },
      {
        sql: 'INSERT INTO miracker_push (endpoint,owner,session,subscription) VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET session=excluded.session,subscription=excluded.subscription,owner=excluded.owner',
        args: [endpoint, id, session, JSON.stringify({ endpoint, keys: { auth, p256dh } })],
      },
    ],
    'write',
  )
  return { enabled: true }
})
