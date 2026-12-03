import { AnimatePresence, m } from 'framer-motion'
import { memo, useMemo } from 'react'
import type { Scene } from './scenes'

const W = 400, H = 800

function ridge(seed: number, y: number, amp: number): string {
  const n = 12
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const v = 0.5 * Math.sin(seed + i * 0.95) + 0.3 * Math.sin(seed * 1.7 + i * 2.3) + 0.2 * Math.sin(seed * 0.3 + i * 4.1)
    return [(i * W) / n, y - amp * Math.pow(0.5 + 0.5 * v, 1.5) * 1.5] as const
  })
  let d = `M0,${H} L0,${pts[0][1]}`
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]
    d += ` Q${x0},${y0} ${(x0 + x1) / 2},${(y0 + y1) / 2}`
  }
  return d + ` L${W},${pts[n][1]} L${W},${H} Z`
}

const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y: (Math.sin(i * 33.1 + 1) * 0.5 + 0.5) * H * 0.55,
  r: 0.8 + (i % 3) * 0.55, d: (i % 9) * 0.35,
}))

function SceneArt({ scene, mode }: { scene: Scene; mode: 'light' | 'dark' }) {
  const seed = scene.id.length * 3.7 + scene.id.charCodeAt(0)
  const paths = useMemo(() => [ridge(seed, 560, 120), ridge(seed + 2, 640, 110), ridge(seed + 5, 720, 90)], [seed])
  const [s1, s2, s3] = scene.sky
  const gid = `sky-${scene.id}`
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s1} /><stop offset=".55" stopColor={s2} /><stop offset="1" stopColor={s3} />
        </linearGradient>
        <radialGradient id={`glow-${scene.id}`}>
          <stop offset="0" stopColor={scene.glow?.color ?? '#fff'} stopOpacity=".9" />
          <stop offset="1" stopColor={scene.glow?.color ?? '#fff'} stopOpacity="0" />
        </radialGradient>
        <filter id="blur-mist"><feGaussianBlur stdDeviation="14" /></filter>
      </defs>
      <rect width={W} height={H} fill={`url(#${gid})`} />
      {scene.glow && <circle cx={scene.glow.x * W} cy={scene.glow.y * H} r="190" fill={`url(#glow-${scene.id})`} opacity={mode === 'dark' ? 0.55 : 0.75} />}
      {scene.stars && STARS.map((s, i) => (
        <circle key={i} className="star" cx={s.x} cy={s.y} r={s.r} fill="#fff" style={{ animationDelay: `${s.d}s` }} />
      ))}
      <path d={paths[0]} fill={scene.ridges[0]} />
      <g className="mist" filter="url(#blur-mist)" opacity=".55"><ellipse cx="120" cy="590" rx="200" ry="26" fill={scene.mist} /><ellipse cx="320" cy="640" rx="180" ry="20" fill={scene.mist} /></g>
      <path d={paths[1]} fill={scene.ridges[1]} />
      <g className="mist" filter="url(#blur-mist)" opacity=".4" style={{ animationDirection: 'alternate-reverse' }}><ellipse cx="260" cy="690" rx="220" ry="24" fill={scene.mist} /></g>
      <path d={paths[2]} fill={scene.ridges[2]} />
    </svg>
  )
}

export const Backdrop = memo(function Backdrop({ scene, mode }: { scene: Scene; mode: 'light' | 'dark' }) {
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <AnimatePresence initial={false}>
        <m.div key={scene.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
          <SceneArt scene={scene} mode={mode} />
        </m.div>
      </AnimatePresence>
      <div className="absolute inset-0" style={{ background: 'var(--veil)' }} />
    </div>
  )
})
