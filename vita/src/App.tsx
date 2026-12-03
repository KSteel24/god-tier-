import { AnimatePresence, m } from 'framer-motion'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Backdrop } from './components/ui/Backdrop'
import { NavBar } from './components/ui/NavBar'
import { SCENES, sceneFor } from './components/ui/scenes'
import { Toaster, toast } from './components/ui/Toast'
import { db } from './core/db/db'
import { dayKey } from './core/date'
import { useMode } from './core/theme'
import { useApp } from './core/store'
import { useTodayTicker } from './core/today'
import { useReminders } from './core/notifications/useReminders'
import { Banners } from './features/profile/Banners'
import Home from './features/steps/Home'
import Onboarding from './features/onboarding/Onboarding'

const Burn = lazy(() => import('./features/calories/Burn'))
const Food = lazy(() => import('./features/calories/Food'))
const Water = lazy(() => import('./features/water/Water'))
const Supplements = lazy(() => import('./features/supplements/Supplements'))
const Sleep = lazy(() => import('./features/sleep/Sleep'))
const Activity = lazy(() => import('./features/steps/Activity'))
const Body = lazy(() => import('./features/profile/Body'))
const Profile = lazy(() => import('./features/profile/Profile'))
const Settings = lazy(() => import('./features/profile/Settings'))
const Achievements = lazy(() => import('./features/profile/Achievements'))
const About = lazy(() => import('./features/profile/About'))

/** Handles manifest shortcuts: ?action=water|meal|sleep */
function useShortcuts(ready: boolean) {
  const nav = useNavigate()
  useEffect(() => {
    if (!ready) return
    const a = new URLSearchParams(window.location.search).get('action')
    if (!a) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    if (a === 'water') {
      const ml = useApp.getState().settings.glassMl
      void db.water.add({ day: dayKey(), ts: Date.now(), ml }).then(() => toast(`+${ml} ml Wasser eingetragen`))
      nav('/water')
    } else if (a === 'meal') nav('/food?add=1')
    else if (a === 'sleep') nav('/sleep')
  }, [ready, nav])
}

export function App() {
  const loc = useLocation()
  const onboarded = useApp((s) => s.onboarded)
  const scene = onboarded ? sceneFor(loc.pathname) : SCENES.welcome
  const mode = useMode(!!scene.forceDark)
  const banners = useReminders()
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }) }, [loc.pathname])
  useTodayTicker()
  useShortcuts(onboarded)

  useEffect(() => {
    document.documentElement.style.background = scene.sky[0]
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', scene.sky[0])
  }, [scene])

  return (
    <div className="fixed inset-0 grid place-items-center sm:p-4" style={{ background: 'radial-gradient(1200px 700px at 50% 0%, #1b2a52, #070b18)' }}>
      <div className="shell relative h-full w-full max-w-[430px] overflow-hidden sm:h-[min(920px,100%)] sm:rounded-[44px] sm:border sm:shadow-2xl" data-mode={mode}
        style={{ '--accent': scene.accent, '--accent-2': scene.accent2, borderColor: 'rgba(255,255,255,.25)' } as React.CSSProperties}>
        <Backdrop scene={scene} mode={mode} />
        <main ref={mainRef} className="scroll absolute inset-0" style={{ padding: 'calc(var(--sat) + 14px) 16px calc(100px + var(--sab))' }}>
          {onboarded && <Banners banners={banners} />}
          <AnimatePresence mode="wait" initial={false}>
            <m.div key={loc.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>
              <Suspense fallback={null}>
                <Routes location={loc}>
                  {onboarded ? (
                    <>
                      <Route path="/welcome" element={<Navigate to="/" replace />} />
                      <Route path="/" element={<Home />} />
                      <Route path="/burn" element={<Burn />} />
                      <Route path="/food" element={<Food />} />
                      <Route path="/water" element={<Water />} />
                      <Route path="/supplements" element={<Supplements />} />
                      <Route path="/sleep" element={<Sleep />} />
                      <Route path="/activity" element={<Activity />} />
                      <Route path="/body" element={<Body />} />
                      <Route path="/profile" element={<Profile />} />
                      <Route path="/settings" element={<Settings />} />
                      <Route path="/achievements" element={<Achievements />} />
                      <Route path="/about" element={<About />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </>
                  ) : (
                    <>
                      <Route path="/welcome" element={<Onboarding />} />
                      <Route path="*" element={<Navigate to="/welcome" replace />} />
                    </>
                  )}
                </Routes>
              </Suspense>
            </m.div>
          </AnimatePresence>
        </main>
        {onboarded && <NavBar />}
        <div id="overlay" className="pointer-events-none absolute inset-0 z-40" />
        <Toaster />
      </div>
    </div>
  )
}
