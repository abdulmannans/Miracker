import { timingSafeEqual } from 'node:crypto'
export default defineEventHandler(async (event) => {
  const secret = useRuntimeConfig().reminderSecret
  const auth = Buffer.from(getHeader(event, 'authorization') || '')
  const expected = Buffer.from('Bearer ' + secret)
  if (!secret || secret.length < 32 || auth.length !== expected.length || !timingSafeEqual(auth, expected))
    throw createError({ statusCode: 403, statusMessage: 'Scheduled delivery only.' })
  await dispatchReminders()
  return { ok: true }
})
