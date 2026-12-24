import type { Account } from '#shared/health'
import { localStamp, dueReminders } from '#shared/routine'
import { rawSend } from './api'
export const deviceMode = ref<'off' | 'open' | 'push'>('off')
export const deviceWarning = ref('')
export function supported() {
  return (
    window.isSecureContext &&
    typeof window.Notification?.requestPermission === 'function' &&
    'serviceWorker' in navigator
  )
}
export const promptKey = (owner: string) => 'miracker:notification-prompt:' + owner
export const blockedHelp =
  'Open site settings beside the address bar, allow notifications for this site, then try again.'
export async function service() {
  if (!('serviceWorker' in navigator)) throw new Error('Service workers are unavailable on this browser.')
  await navigator.serviceWorker.register('/miracker-sw.js', { scope: '/' })
  return await navigator.serviceWorker.ready
}
const flag = (owner: string) => 'miracker:notify:' + owner
export async function connectDevice(owner: string) {
  deviceWarning.value = ''
  if (!supported() || Notification.permission !== 'granted' || !localStorage.getItem(flag(owner))) {
    deviceMode.value = 'off'
    return
  }
  deviceMode.value = 'open'
  try {
    const reg = await service()
    const sub = await reg.pushManager?.getSubscription()
    if (!sub) return
    if (
      (
        await rawSend<{ enabled: boolean }>(
          '/api/push/device',
          { action: 'status', subscription: sub.toJSON() },
          owner,
        )
      ).enabled
    )
      deviceMode.value = 'push'
  } catch {
    deviceWarning.value = 'Background delivery unavailable. Reconnect or enable again.'
  }
}
export async function enableDevice(owner: string) {
  deviceWarning.value = ''
  if (!supported()) return
  // Keep the native request in the button's click handler, before any network calls.
  const permission =
    Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
  if (permission !== 'granted') {
    deviceMode.value = 'off'
    deviceWarning.value =
      permission === 'denied' ? blockedHelp : 'Permission left undecided. Notifications are still off.'
    return
  }
  const reg = await service()
  localStorage.setItem(flag(owner), 'on')
  deviceMode.value = 'open'
  try {
    if (!reg.pushManager) return
    const { key } = await $fetch<{ key: string | null }>('/api/push/key')
    if (!key) return
    const existing = await reg.pushManager.getSubscription()
    const sub =
      existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }))
    await rawSend('/api/push/device', { action: 'enable', subscription: sub.toJSON() }, owner)
    deviceMode.value = 'push'
  } catch {
    deviceWarning.value = 'Push registration failed. Reminders can run while Miracker is open.'
  }
}
export async function disableDevice(owner: string, logout = false) {
  if (!logout) {
    await rawSend('/api/push/device', { action: 'disable' }, owner)
    localStorage.setItem(promptKey(owner), 'hidden')
  }
  localStorage.removeItem(flag(owner))
  deviceMode.value = 'off'
  deviceWarning.value = ''
  if ('serviceWorker' in navigator)
    try {
      const reg = await navigator.serviceWorker.getRegistration('/')
      const sub = await reg?.pushManager?.getSubscription()
      if (sub) await sub.unsubscribe()
      for (const n of (await reg?.getNotifications()) ?? []) n.close()
    } catch {}
}
export async function testDevice() {
  const reg = await service()
  await reg.showNotification('Miracker', {
    body: 'Test reminder · Your daily routine is ready.',
    tag: 'miracker-test',
    icon: '/mark.svg',
  })
}
export async function checkDevice(user: Account) {
  if (!user.profile || deviceMode.value === 'off' || !supported()) return
  if (Notification.permission !== 'granted' || !localStorage.getItem(flag(user.scope!))) {
    deviceMode.value = 'off'
    return
  }
  if (deviceMode.value === 'push' && navigator.onLine) return
  const stamp = localStamp(user.profile.zone)
  const key = flag(user.scope!) + ':last'
  if (localStorage.getItem(key) === stamp || !dueReminders(user, stamp).length) return
  localStorage.setItem(key, stamp)
  try {
    const reg = await service()
    await reg.showNotification('Miracker', {
      body: 'Open your daily routine to check in.',
      tag: 'miracker-' + stamp,
      icon: '/mark.svg',
    })
  } catch {
    localStorage.removeItem(key)
  }
}
