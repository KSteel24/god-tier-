import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Goal, Sex } from './calc'

export interface Profile { sex: Sex; age: number; heightCm: number; weightKg: number; activity: number; goal: Goal; goalPct: number | null }
export interface Reminders {
  water: { enabled: boolean; intervalMin: number; from: string; to: string }
  supplements: { enabled: boolean }
  sleep: { enabled: boolean; time: string }
}
export interface Settings {
  units: 'metric' | 'imperial'
  theme: 'auto' | 'light' | 'dark'
  stepGoal: number
  stepLengthCm: number | null
  stepView: 'steps' | 'km' | 'both'
  waterGoalMl: number | null
  glassMl: number
  addActiveToBudget: boolean
  sleepGoalMin: number
  haptics: boolean
  demo: boolean
  reminders: Reminders
}

export const defaultProfile: Profile = { sex: 'diverse', age: 30, heightCm: 175, weightKg: 70, activity: 1, goal: 'maintain', goalPct: null }
export const defaultSettings: Settings = {
  units: 'metric', theme: 'dark', stepGoal: 10000, stepLengthCm: null, stepView: 'both',
  waterGoalMl: null, glassMl: 250, addActiveToBudget: true, sleepGoalMin: 480, haptics: true, demo: false,
  reminders: {
    water: { enabled: false, intervalMin: 90, from: '08:00', to: '22:00' },
    supplements: { enabled: false },
    sleep: { enabled: false, time: '22:30' },
  },
}

interface State {
  onboarded: boolean
  profile: Profile
  settings: Settings
  lastReminderCheck: number
  sleepStart: number | null
  setSleepStart: (t: number | null) => void
  setProfile: (p: Partial<Profile>) => void
  setSettings: (s: Partial<Settings>) => void
  setReminders: <K extends keyof Reminders>(k: K, v: Partial<Reminders[K]>) => void
  completeOnboarding: (p: Profile, s?: Partial<Settings>) => void
  touchReminderCheck: (t: number) => void
  replaceAll: (v: { profile?: Profile; settings?: Settings; onboarded?: boolean }) => void
  reset: () => void
}

export const useApp = create<State>()(
  persist(
    (set) => ({
      onboarded: false,
      profile: defaultProfile,
      settings: defaultSettings,
      lastReminderCheck: Date.now(),
      sleepStart: null,
      setSleepStart: (t) => set({ sleepStart: t }),
      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      setSettings: (v) => set((s) => ({ settings: { ...s.settings, ...v } })),
      setReminders: (k, v) => set((s) => ({ settings: { ...s.settings, reminders: { ...s.settings.reminders, [k]: { ...s.settings.reminders[k], ...v } } } })),
      completeOnboarding: (profile, s) => set((st) => ({ onboarded: true, profile, settings: { ...st.settings, ...s } })),
      touchReminderCheck: (t) => set({ lastReminderCheck: t }),
      replaceAll: (v) => set((s) => ({
        profile: v.profile ? { ...defaultProfile, ...v.profile } : s.profile,
        settings: v.settings ? mergeSettings(v.settings) : s.settings,
        onboarded: v.onboarded ?? s.onboarded,
      })),
      reset: () => set({ sleepStart: null, onboarded: false, profile: defaultProfile, settings: defaultSettings, lastReminderCheck: Date.now() }),
    }),
    {
      name: 'vita.settings',
      version: 1,
      migrate: (persisted) => persisted as State,
      partialize: (s) => ({ sleepStart: s.sleepStart, onboarded: s.onboarded, profile: s.profile, settings: s.settings, lastReminderCheck: s.lastReminderCheck }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>
        return { ...current, ...p, profile: { ...defaultProfile, ...p.profile }, settings: mergeSettings(p.settings ?? {}) }
      },
    },
  ),
)

export function mergeSettings(s: Partial<Settings>): Settings {
  return { ...defaultSettings, ...s, reminders: { ...defaultSettings.reminders, ...s.reminders,
    water: { ...defaultSettings.reminders.water, ...s.reminders?.water },
    supplements: { ...defaultSettings.reminders.supplements, ...s.reminders?.supplements },
    sleep: { ...defaultSettings.reminders.sleep, ...s.reminders?.sleep } } }
}
