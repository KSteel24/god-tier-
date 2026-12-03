import { useApp } from './store'

/** Short vibration where supported (Android). iOS Safari ignores the Vibration API. */
export function haptic(ms: number | number[] = 10) {
  if (!useApp.getState().settings.haptics) return
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms)
}
