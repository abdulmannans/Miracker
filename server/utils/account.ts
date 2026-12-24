import type { H3Event } from 'h3'
import { createHash, randomBytes } from 'node:crypto'
const tokenName = 'miracker_session'
const cookieOptions = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: !import.meta.dev && process.env.MIRACKER_LOCAL !== '1',
}
const hashValue = (value: string) => createHash('sha256').update(value).digest('hex')
export const sessionKey = (event: H3Event) => hashValue(getCookie(event, tokenName) || '')
export function badInput(statusMessage: string): never {
  throw createError({ statusCode: 400, statusMessage })
}
export async function account(event: H3Event) {
  const db = await database()
  const { rows } = await db.execute({
    sql: `SELECT id,email,profile FROM miracker_users u JOIN miracker_sessions s
    ON u.id=s.owner WHERE s.token_hash=? AND s.expires>?`,
    args: [sessionKey(event), Date.now()],
  })
  if (!rows[0]) throw createError({ statusCode: 401, statusMessage: 'Sign in to continue.' })
  const scope = getHeader(event, 'x-miracker-owner')
  if (scope && scope !== rows[0].id)
    throw createError({ statusCode: 409, statusMessage: 'Your signed-in account changed. Reload Miracker.' })
  return {
    id: String(rows[0].id),
    email: String(rows[0].email),
    profileText: rows[0].profile ? String(rows[0].profile) : null,
    profile: rows[0].profile ? JSON.parse(String(rows[0].profile)) : null,
  }
}
export async function endSession(event: H3Event) {
  const db = await database()
  await db.batch(
    [
      {
        sql: 'DELETE FROM miracker_push WHERE session=? OR session IN (SELECT token_hash FROM miracker_sessions WHERE expires<=?)',
        args: [sessionKey(event), Date.now()],
      },
      {
        sql: 'DELETE FROM miracker_sessions WHERE token_hash=? OR expires<=?',
        args: [sessionKey(event), Date.now()],
      },
    ],
    'write',
  )
  deleteCookie(event, tokenName, cookieOptions)
}
export async function beginSession(event: H3Event, id: string) {
  const db = await database()
  const token = randomBytes(32).toString('base64url')
  const maxAge = 60 * 60 * 24 * 14
  await endSession(event)
  await db.execute({
    sql: 'INSERT INTO miracker_sessions VALUES(?,?,?)',
    args: [hashValue(token), id, Date.now() + maxAge * 1000],
  })
  setCookie(event, tokenName, token, {
    ...cookieOptions,
    secure: cookieOptions.secure || getRequestHost(event) === 'miracker.test',
    maxAge,
  })
  return { ok: true }
}
export async function throttle(event: H3Event, subject?: string) {
  const db = await database()
  const now = Date.now(),
    period = 600000
  const key = hashValue(
    [subject ? 'email' : 'origin', subject || getRequestIP(event) || 'local', Math.floor(now / period)].join(
      ':',
    ),
  )
  const [, hit] = await db.batch(
    [
      { sql: 'DELETE FROM miracker_limits WHERE expires<?', args: [now] },
      {
        sql: 'INSERT INTO miracker_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',
        args: [key, now + period],
      },
    ],
    'write',
  )
  if (Number(hit?.rows[0]?.count) > (subject ? 12 : 80))
    throw createError({ statusCode: 429, statusMessage: 'Too many attempts. Try again in ten minutes.' })
}
export async function googleChallenge(event: H3Event, consume = false) {
  const db = await database()
  const cookie = 'miracker_google'
  if (consume) {
    const nonce = getCookie(event, cookie)
    deleteCookie(event, cookie, cookieOptions)
    if (
      !nonce ||
      !(
        await db.execute({
          sql: 'DELETE FROM miracker_challenges WHERE nonce=? AND expires>?',
          args: [nonce, Date.now()],
        })
      ).rowsAffected
    )
      badInput('Google sign-in expired. Refresh and try again.')
    return nonce
  }
  const nonce = randomBytes(32).toString('base64url')
  await db.batch(
    [
      { sql: 'DELETE FROM miracker_challenges WHERE expires<=?', args: [Date.now()] },
      { sql: 'INSERT INTO miracker_challenges VALUES(?,?)', args: [nonce, Date.now() + 600000] },
    ],
    'write',
  )
  setCookie(event, cookie, nonce, { ...cookieOptions, maxAge: 600 })
  return nonce
}
