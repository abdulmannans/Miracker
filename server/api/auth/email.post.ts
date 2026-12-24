import { randomUUID } from 'node:crypto'
import { compare, hash } from 'bcryptjs'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = body?.password
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) badInput('Enter a valid email.')
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72)
    badInput('Use at least 12 characters and no more than 72 bytes.')
  await throttle(event)
  await throttle(event, email)
  const db = await database()
  if (body.action === 'signup') {
    const id = randomUUID()
    const result = await db.execute({
      sql: 'INSERT INTO miracker_users(id,email,password_hash) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',
      args: [id, email, await hash(password, 12)],
    })
    if (!result.rowsAffected)
      throw createError({
        statusCode: 409,
        statusMessage: 'Could not create an account. Try signing in with your original method.',
      })
    return beginSession(event, id)
  }
  if (body.action !== 'login') badInput('Choose sign in or sign up.')
  const row = (
    await db.execute({ sql: 'SELECT id,password_hash FROM miracker_users WHERE email=?', args: [email] })
  ).rows[0]
  const valid = row?.password_hash
    ? await compare(password, String(row.password_hash))
    : await hash(password, 12).then(() => false)
  if (!valid || !row)
    throw createError({
      statusCode: 401,
      statusMessage: 'Incorrect email or password. Check your sign-in method.',
    })
  return beginSession(event, String(row.id))
})
