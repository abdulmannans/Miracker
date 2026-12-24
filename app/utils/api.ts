import { owner, offline, queued, enqueue, httpCode, trusted } from './offline'
import type { Update } from '#shared/offline'
export function rawSend<T = { ok: boolean }>(path: string, body: Record<string, unknown> = {}, scope = '') {
  return $fetch<T>(path, {
    method: 'POST',
    headers: {
      'x-miracker': '1',
      'content-type': 'application/json',
      ...(scope ? { 'x-miracker-owner': scope } : {}),
    },
    body,
    retry: 0,
    timeout: 12000,
    onResponseError({ response }) {
      if (response.status === 401 && !path.startsWith('/api/auth/'))
        window.dispatchEvent(new Event('session-ended'))
    },
  })
}
export async function send<T = { ok: boolean }>(
  path: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const log =
    path === '/api/check' || path === '/api/daily' || (path === '/api/entries' && body.manual === true)
  if (log && (!navigator.onLine || offline.value || queued.value))
    return (await enqueue({ url: path, body } as Update)) as T
  if (!path.startsWith('/api/auth/') && (!navigator.onLine || queued.value))
    throw {
      data: {
        statusMessage: 'Reconnect and sync pending changes before editing your plan or importing files.',
      },
    }
  try {
    return await rawSend<T>(path, body, owner.value)
  } catch (e) {
    if (log && trusted.value && !httpCode(e)) return (await enqueue({ url: path, body } as Update)) as T
    throw e
  }
}
export function message(error: unknown) {
  const data = (error as { data?: { statusMessage?: string } })?.data
  return (
    data?.statusMessage ||
    (error instanceof Error && !('response' in error) && error.name !== 'FetchError'
      ? error.message
      : 'Could not reach Miracker. Check your connection and retry.')
  )
}
