import { randomBytes } from 'node:crypto'

// Both addresses must reach the same local Nuxt process. No Google credentials
// or cookies cross origins. Restarting the dev server expires pending approvals.
const grants = new Map<string, { session: string; expires: number }>()

export default defineEventHandler(async (event) => {
  if (!import.meta.dev || process.env.NETLIFY) throw createError({ statusCode: 404 })
  const origin = getHeader(event, 'origin')
  const body = await readBody(event)
  const now = Date.now()
  for (const [code, grant] of grants) if (grant.expires <= now) grants.delete(code)

  if (origin === 'http://localhost:3000' && body?.action === 'approve') {
    await account(event)
    await throttle(event)
    const code = randomBytes(32).toString('base64url')
    grants.set(code, { session: sessionKey(event), expires: now + 30000 })
    return { code }
  }
  if (origin !== 'https://miracker.test' || body?.action !== 'redeem' || typeof body.code !== 'string')
    throw createError({ statusCode: 403 })
  const grant = grants.get(body.code)
  grants.delete(body.code)
  if (!grant) badInput('Approval expired. Open the sign-in window again.')
  const db = await database()
  const { rows } = await db.execute({
    sql: 'SELECT owner FROM miracker_sessions WHERE token_hash=? AND expires>?',
    args: [grant.session, Date.now()],
  })
  if (!rows[0]) badInput('Sign in again on localhost.')
  return beginSession(event, String(rows[0].owner))
})
