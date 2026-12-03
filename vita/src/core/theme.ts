import { useEffect, useState } from 'react'
import { useApp } from './store'

export function useSystemDark(): boolean {
  const q = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null
  const [dark, setDark] = useState(q?.matches ?? true)
  useEffect(() => {
    if (!q) return
    const h = (e: MediaQueryListEvent) => setDark(e.matches)
    q.addEventListener('change', h)
    return () => q.removeEventListener('change', h)
  }, [q])
  return dark
}

export function useMode(forceDark = false): 'light' | 'dark' {
  const theme = useApp((s) => s.settings.theme)
  const sys = useSystemDark()
  if (forceDark) return 'dark'
  return theme === 'auto' ? (sys ? 'dark' : 'light') : theme
}
