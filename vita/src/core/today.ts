import { useEffect } from 'react'
import { create } from 'zustand'
import { dayKey, msUntilNextDay } from './date'

export const useToday = create<{ day: string; refresh: () => void }>((set) => ({
  day: dayKey(),
  refresh: () => set((s) => (s.day === dayKey() ? s : { day: dayKey() })),
}))

/** Keeps "today" correct across midnight, DST changes and resumed tabs. */
export function useTodayTicker() {
  const refresh = useToday((s) => s.refresh)
  const day = useToday((s) => s.day)
  useEffect(() => {
    const t = setTimeout(refresh, msUntilNextDay() + 500)
    const vis = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('focus', vis)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('focus', vis) }
  }, [day, refresh])
}
