// Hosted deployments have no long-lived Nuxt process.
export const config = { schedule: '* * * * *' }
export default async function () {
  const origin = process.env.URL
  const secret = process.env.NUXT_REMINDER_SECRET
  if (!origin || !secret) return
  const result = await fetch(new URL('/api/push/dispatch', origin), {
    method: 'POST',
    redirect: 'error',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-miracker': '1',
      authorization: 'Bearer ' + secret,
    },
    body: '{}',
  })
  if (!result.ok) throw new Error('Scheduled reminder dispatch failed')
}
