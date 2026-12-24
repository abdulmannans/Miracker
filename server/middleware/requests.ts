export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return
  setHeader(event, 'cache-control', 'no-store, private')
  if (event.method === 'GET' || event.method === 'HEAD') return
  const origin = getHeader(event, 'origin')
  let sameHost = false
  try {
    sameHost = !!origin && new URL(origin).host === getRequestHost(event)
  } catch {}
  if (
    !sameHost ||
    getHeader(event, 'x-miracker') !== '1' ||
    !getHeader(event, 'content-type')?.startsWith('application/json') ||
    !['same-origin', undefined].includes(getHeader(event, 'sec-fetch-site'))
  ) {
    throw createError({ statusCode: 403, statusMessage: 'Open Miracker directly and try again.' })
  }
  const length = Number(getHeader(event, 'content-length'))
  if (
    !Number.isFinite(length) ||
    length > (path.startsWith('/api/auth/') || path === '/api/support' ? 16384 : 800000)
  )
    throw createError({ statusCode: 413, statusMessage: 'Request too large.' })
})
