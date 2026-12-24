import { randomUUID } from 'node:crypto'
import { topics, messageLimit } from '#shared/contact'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const message = typeof body?.message === 'string' ? body.message.trim() : ''
  const topic = body?.topic
  if (body?.website || !topics.includes(topic)) badInput('Choose a support topic.')
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    badInput('Enter a valid reply address.')
  if (message.length < 5 || message.length > messageLimit)
    badInput('Write a message of 5 to ' + messageLimit + ' characters.')
  await throttle(event, 'support:' + email)
  await throttle(event, 'support-ip:' + (getRequestIP(event) || 'local'))
  const db = await database()
  const id = randomUUID()
  await db.execute({
    sql: 'INSERT INTO miracker_support (id,created,email,topic,message) VALUES(?,?,?,?,?)',
    args: [id, Date.now(), email, topic, message],
  })
  setResponseStatus(event, 201)
  return { id }
})
