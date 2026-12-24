import {
  project,
  reconcile,
  updateIssue,
  values,
  describeUpdate,
  checkBody,
  type Pending,
  type Update,
} from '#shared/offline'
import type { Account } from '#shared/health'
import { valueFor } from '#shared/daily'
import { rawSend } from './api'
import { service } from './device'

type Saved = { base: Account; queue: Pending[] }
const marker = 'miracker:trusted'
export const owner = ref('')
export const offline = ref(false)
export const trusted = ref(false)
export const queued = ref(0)
export const syncing = ref(false)
export const conflict = shallowRef<{
  item: Pending
  local: string
  server: string
  canReplace: boolean
} | null>(null)
let db: Promise<IDBDatabase> | undefined
function store<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  db ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('miracker-offline', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('accounts')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
  return db.then(
    (database) =>
      new Promise((resolve, reject) => {
        const tx = database.transaction('accounts', mode)
        const request = fn(tx.objectStore('accounts'))
        tx.oncomplete = () => resolve(request.result)
        tx.onabort = () => reject(tx.error)
      }),
  )
}
const read = (id: string): Promise<Saved | undefined> => store('readonly', (s) => s.get(id))
async function write(state: Saved) {
  await store('readwrite', (s) => s.put(JSON.parse(JSON.stringify(state)), state.base.scope!))
  queued.value = state.queue.length
}
async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request('miracker-logs', fn)
  return fn()
}
function projected(state: Saved) {
  return state.queue.reduce((user, item) => project(user, item.update), state.base)
}
async function prepareShell() {
  const reg = await service()
  const urls = performance
    .getEntriesByType('resource')
    .map((e) => e.name)
    .filter((url) => url.startsWith(location.origin + '/_nuxt/'))
  const channel = new MessageChannel()
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Offline setup timed out. Try again online.')), 40000)
    channel.port1.onmessage = (e) => {
      clearTimeout(timeout)
      e.data ? resolve() : reject(new Error('Could not cache app files. Retry online.'))
    }
    reg.active!.postMessage({ type: 'prepare', urls }, [channel.port2])
  })
}
export async function enableOffline(user: Account) {
  if (!user.scope || offline.value) throw new Error('Reconnect before enabling offline use.')
  await prepareShell()
  await withLock(async () => {
    if (owner.value !== user.scope) throw new Error('Reopen settings for this account.')
    const old = await read(user.scope)
    await write({ base: user, queue: old?.queue ?? [] })
    localStorage.setItem(marker, user.scope)
    trusted.value = true
  })
}
export async function disableOffline(id: string) {
  await withLock(async () => {
    const existing = await read(id)
    if (existing?.queue.length) throw new Error('Sync pending changes before removing offline data.')
    await store('readwrite', (s) => s.delete(id))
    if (localStorage.getItem(marker) === id) localStorage.removeItem(marker)
    trusted.value = false
    await caches.delete('miracker-shell-v1')
  })
}
export function forgetActive() {
  if (localStorage.getItem(marker) === owner.value) localStorage.removeItem(marker)
  owner.value = ''
  offline.value = trusted.value = false
  queued.value = 0
  conflict.value = null
}
export function httpCode(e: unknown) {
  const error = e as { statusCode?: number; response?: { status?: number } }
  return error?.statusCode ?? error?.response?.status ?? 0
}
function problem(text: string) {
  return { data: { statusMessage: text } }
}
async function replay(saved: Saved) {
  const id = saved.base.scope!
  conflict.value = null
  while (saved.queue.length) {
    const item = saved.queue[0]!
    if (item.owner !== id) throw problem('Sign back in to the original account to sync.')
    const u = item.update
    let status = reconcile(saved.base, u)
    if (status === 'send') {
      try {
        const result = await rawSend<{ added?: number }>(u.url, u.body, id)
        if (result.added === 0) status = 'conflict'
        else saved.base = project(saved.base, u)
      } catch (e) {
        if (![400, 409].includes(httpCode(e))) throw e
        status = 'conflict'
      }
    }
    if (status === 'conflict') {
      const latest = await $fetch<Account>('/api/me', { retry: 0, headers: { 'x-miracker-owner': id } })
      saved.base = latest
      if (reconcile(latest, u) !== 'applied') {
        const canReplace =
          u.url !== '/api/entries' &&
          !updateIssue(latest, u) &&
          !(
            u.url === '/api/check' &&
            u.body.task === 'Evening walk' &&
            u.body.planned !== (latest.profile?.eveningMinutes ?? 15)
          )
        conflict.value = { item, ...values(latest, u), canReplace }
        await write(saved)
        break
      }
    }
    saved.queue.shift()
    await write(saved)
  }
}
export async function loadAccount(): Promise<Account> {
  return withLock(async () => {
    let live: Account | undefined
    const prior = localStorage.getItem(marker)
    if (navigator.onLine) {
      try {
        live = await $fetch<Account>('/api/me', { retry: 0, timeout: 10000 })
      } catch (e) {
        if (httpCode(e) === 401) {
          localStorage.removeItem(marker)
          throw e
        }
        if (httpCode(e) && httpCode(e) < 500) throw e
      }
    }
    if (!live) {
      offline.value = true
      if (!prior || (owner.value && owner.value !== prior))
        throw problem('Offline. Reconnect to open this account.')
      const saved = await read(prior)
      if (!saved || saved.base.scope !== prior) throw problem('Reconnect to load your account.')
      owner.value = prior
      trusted.value = true
      queued.value = saved.queue.length
      return projected(saved)
    }
    const id = live.scope!
    if (prior && prior !== id) localStorage.removeItem(marker)
    owner.value = id
    offline.value = false
    trusted.value = prior === id
    queued.value = 0
    conflict.value = null
    if (!('indexedDB' in window)) return live
    const saved = await read(id).catch(() => undefined)
    if (!saved || (!trusted.value && !saved.queue.length)) {
      if (saved && !trusted.value) await store('readwrite', (s) => s.delete(id))
      return live
    }
    saved.base = live
    if (saved.queue.length) {
      syncing.value = true
      queued.value = saved.queue.length
      try {
        await replay(saved)
      } catch (e) {
        if (httpCode(e)) throw e
        offline.value = true
      } finally {
        syncing.value = false
      }
    }
    if (trusted.value || saved.queue.length) await write(saved)
    else await store('readwrite', (s) => s.delete(id))
    return projected(saved)
  })
}
export function enqueue(update: Update) {
  return withLock(async () => {
    const id = owner.value
    if (!id || localStorage.getItem(marker) !== id)
      throw problem('Offline. Reconnect to save or enable offline use on this device first.')
    const saved = await read(id)
    if (!saved || saved.base.scope !== id) throw problem('Offline setup incomplete. Reconnect and retry.')
    const user = projected(saved)
    const issue = updateIssue(user, update)
    if (issue) throw problem(issue)
    if (reconcile(user, update) === 'conflict')
      throw problem('This entry changed in another tab. Retry with the latest value.')
    saved.queue.push({ update, id: crypto.randomUUID(), owner: id, label: describeUpdate(update) })
    await write(saved)
    offline.value = !navigator.onLine || !conflict.value
    return { ok: true, added: 1, queued: true }
  })
}
export async function resolveQueued(useMine: boolean) {
  await withLock(async () => {
    const c = conflict.value
    if (!c || (useMine && !c.canReplace)) return
    const saved = await read(owner.value)
    if (!saved || saved.queue[0]?.id !== c.item.id) return
    const u = saved.queue[0].update
    if (!useMine) saved.queue.shift()
    else if (u.url === '/api/daily') u.body.previous = valueFor(saved.base, u.body.day, u.body.kind) ?? null
    else if (u.url === '/api/check')
      u.body = checkBody(saved.base, u.body.task, u.body.day, u.body.amount, u.body.elapsed)
    await write(saved)
    conflict.value = null
  })
}
