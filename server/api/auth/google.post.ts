import { OAuth2Client } from 'google-auth-library'
import { randomUUID } from 'node:crypto'

const google = new OAuth2Client()
export default defineEventHandler(async (event) => {
  const audience = useRuntimeConfig(event).public.googleClientId
  if (!audience) throw createError({ statusCode: 503, statusMessage: 'Google sign-in is not configured.' })
  await throttle(event)
  const body = await readBody(event)
  if (body?.action === 'prepare') return { nonce: await googleChallenge(event) }
  if (typeof body?.credential !== 'string' || !body.credential) badInput('Missing Google credential.')
  const nonce = await googleChallenge(event, true)
  const ticket = await google.verifyIdToken({ idToken: body.credential, audience }).catch(() => null)
  const payload = ticket?.getPayload()
  if (
    !payload?.email_verified ||
    !payload.email ||
    !payload.sub ||
    !('nonce' in payload) ||
    payload.nonce !== nonce
  )
    throw createError({
      statusCode: 401,
      statusMessage: 'Google could not verify this sign-in. Please retry.',
    })
  const db = await database()
  // A matching email alone never links a new identity to existing health records.
  await db.execute({
    sql: 'INSERT INTO miracker_users(id,email,google_subject) VALUES(?,?,?) ON CONFLICT DO NOTHING',
    args: [randomUUID(), payload.email.toLowerCase(), payload.sub],
  })
  const row = (
    await db.execute({ sql: 'SELECT id FROM miracker_users WHERE google_subject=?', args: [payload.sub] })
  ).rows[0]
  if (!row) throw createError({ statusCode: 409, statusMessage: 'This email uses another sign-in method.' })
  return beginSession(event, String(row.id))
})
