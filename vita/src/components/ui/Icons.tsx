import { m } from 'framer-motion'
import { useId } from 'react'

export function ShoeIcon({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M2.5 15.2c0-1 .55-1.65 1.5-1.95l3.4-1.1 1.7-3.5c.2-.4.7-.6 1.1-.4l1.5.75c.8 1.7 2.1 2.8 4 3.3l3.3.85c1.1.3 1.9 1.3 1.9 2.4v.9H2.5z" />
      <path d="M2.5 17.1h19v1.7h-19z" opacity=".75" />
      <path d="M9.3 10.1l1.1-.9M10.9 11.4l1.2-.9" stroke="var(--glass-strong)" strokeWidth=".9" strokeLinecap="round" />
    </svg>
  )
}

export function FlameArt({ size = 80, flicker = true }: { size?: number; flicker?: boolean }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={flicker ? 'flame' : ''} aria-hidden="true" style={{ filter: 'drop-shadow(0 0 14px #ff7a2a)' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff3d2e" /><stop offset=".55" stopColor="#ff8a1f" /><stop offset="1" stopColor="#ffd34a" /></linearGradient>
      </defs>
      <path d="M32 4c2 10 14 16 14 32a14 14 0 0 1-28 0c0-7 4-11 7-15 1 5 3 7 5 8-2-9 0-18 2-25z" fill={`url(#${id})`} />
      <path d="M32 30c1.5 6 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 4-8 .5 3 1.5 4 3 4-1-4-.5-8 1-12z" fill="#fff3b0" opacity=".9" />
    </svg>
  )
}

export function CapsuleArt({ size = 70, color = '#a58bff', angle = -35 }: { size?: number; color?: string; angle?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ filter: `drop-shadow(0 4px 10px ${color}88)` }}>
      <g transform={`rotate(${angle} 32 32)`}>
        <rect x="6" y="20" width="52" height="24" rx="12" fill="#f4f1ff" />
        <path d="M32 20h14a12 12 0 0 1 0 24H32z" fill={color} />
        <rect x="10" y="24" width="44" height="5" rx="2.5" fill="#fff" opacity=".55" />
      </g>
    </svg>
  )
}

export function RunnerFigure({ size = 220 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <g stroke="#0e1424" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M54 33L45 58" /><path d="M51 39l15 9 10-9" /><path d="M49 39L35 45l-7 12" />
        <path d="M45 58l18 8-2 20" /><path d="M45 58L31 72l-16 3" />
      </g>
      <circle cx="58" cy="21" r="8.5" fill="#0e1424" />
    </svg>
  )
}

export function BodyFigure({ height = 230 }: { height?: number }) {
  return (
    <svg height={height} viewBox="0 0 100 220" aria-hidden="true" style={{ filter: 'drop-shadow(0 0 12px rgba(180,225,255,.7))' }}>
      <g fill="var(--field)" stroke="var(--fg2)" strokeWidth="1.8" strokeLinejoin="round">
        <circle cx="50" cy="17" r="11.5" />
        <path d="M33 36q17-7 34 0l8 52-8 3-4-26-1 56 4 90h-11l-3-88-3 88H37l4-90-1-56-4 26-8-3z" />
      </g>
      <path d="M50 38v70" stroke="var(--fg3)" strokeWidth="1" />
    </svg>
  )
}

/** Glass with animated water level (0..1) and splash droplets. */
export function WaterGlass({ level, size = 200 }: { level: number; size?: number }) {
  const id = useId()
  const L = Math.min(1, Math.max(0, level))
  const top = 115 - L * 99
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 120 126" aria-hidden="true">
      <defs>
        <clipPath id={id}><path d="M22 22h76l-9 92a8 8 0 0 1-8 7H39a8 8 0 0 1-8-7z" /></clipPath>
        <linearGradient id={id + 'w'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fe3ff" stopOpacity=".95" /><stop offset="1" stopColor="#2f8fe0" stopOpacity=".95" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id})`}>
        <m.g initial={{ y: 128 }} animate={{ y: top }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
          <rect x="0" y="6" width="120" height="120" fill={`url(#${id}w)`} />
          <g className="wave"><path d="M0 6q15-8 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0V24H0z" fill="#d6f5ff" opacity=".55" /></g>
        </m.g>
      </g>
      <path d="M22 22h76l-9 92a8 8 0 0 1-8 7H39a8 8 0 0 1-8-7z" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.85)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M34 28l5 78" stroke="rgba(255,255,255,.55)" strokeWidth="3" strokeLinecap="round" />
      {[[16, 12, 3.2], [104, 8, 2.6], [10, 26, 2], [110, 24, 3], [96, 2, 2]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#bfeaff" opacity=".9" className="floaty" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
    </svg>
  )
}

export function GlassSlot({ filled, size = 30 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 24 29" aria-hidden="true">
      <path d="M3 3h18l-2.2 22a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8z" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.8)" strokeWidth="1.6" strokeLinejoin="round" />
      {filled && <path d="M4.4 11h15.2l-1.5 14a1.4 1.4 0 0 1-1.4 1.2H7.3a1.4 1.4 0 0 1-1.4-1.2z" fill="#4fc3ff" />}
    </svg>
  )
}
