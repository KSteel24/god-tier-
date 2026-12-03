export type Perm = 'granted' | 'denied' | 'default' | 'unsupported'

export const permission = (): Perm => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

export async function requestPermission(): Promise<Perm> {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.requestPermission()
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Shows through the service worker when possible (works when the page is backgrounded). */
export async function notify(title: string, body: string, tag: string, url = './') {
  if (permission() !== 'granted') return false
  const opts: NotificationOptions = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url } }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) { await reg.showNotification(title, opts); return true }
    new Notification(title, opts)
    return true
  } catch { return false }
}

export function setBadge(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  if (n > 0) nav.setAppBadge?.(n).catch(() => {})
  else nav.clearAppBadge?.().catch(() => {})
}

export const triggersSupported = () => typeof window !== 'undefined' && 'TimestampTrigger' in window

interface Planned { title: string; body: string; tag: string; at: number }

/** Experimental Notification Triggers: exact background reminders without a server, only where the browser offers them. */
export async function scheduleTriggers(items: Planned[]): Promise<boolean> {
  if (!triggersSupported() || permission() !== 'granted') return false
  try {
    const reg = await navigator.serviceWorker.ready
    const TT = (window as unknown as { TimestampTrigger: new (t: number) => unknown }).TimestampTrigger
    const old = await reg.getNotifications({ includeTriggered: false } as unknown as GetNotificationOptions)
    old.forEach((n) => n.close())
    for (const it of items) {
      await reg.showNotification(it.title, { body: it.body, tag: it.tag, icon: 'icons/icon-192.png', showTrigger: new TT(it.at) } as NotificationOptions)
    }
    return true
  } catch { return false }
}
