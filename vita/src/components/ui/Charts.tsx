import { m } from 'framer-motion'
import { useId } from 'react'

interface BarProps {
  values: number[]
  labels: string[]
  color?: string
  color2?: string
  goal?: number
  height?: number
  format?: (n: number) => string
  title: string
}

export function BarChart({ values, labels, color = 'var(--accent)', color2, goal, height = 120, format = (n) => String(Math.round(n)), title }: BarProps) {
  const id = useId()
  const W = 320, padB = 22, padT = 8
  const max = Math.max(1, goal ?? 0, ...values)
  const bw = W / values.length
  const gap = Math.min(10, bw * 0.3)
  const h = height - padB - padT
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={`${title}: ${values.map((v, i) => `${labels[i]} ${format(v)}`).join(', ')}`}>
      <defs><linearGradient id={id} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={color2 ?? color} stopOpacity=".55" /><stop offset="1" stopColor={color} /></linearGradient></defs>
      {goal != null && <line x1="0" x2={W} y1={padT + h - (goal / max) * h} y2={padT + h - (goal / max) * h} stroke="var(--fg3)" strokeDasharray="4 5" strokeWidth="1.2" />}
      {values.map((v, i) => {
        const bh = Math.max(4, (v / max) * h)
        const last = i === values.length - 1
        return (
          <g key={i}>
            <m.rect x={i * bw + gap / 2} width={bw - gap} rx={Math.min(7, (bw - gap) / 2)} fill={`url(#${id})`} opacity={v <= 0 ? 0.28 : last ? 1 : 0.85}
              initial={{ y: padT + h, height: 0 }} animate={{ y: padT + h - bh, height: bh }} transition={{ duration: 0.7, delay: i * 0.04, ease: 'easeOut' }}
              style={last ? { filter: `drop-shadow(0 0 6px ${color})` } : undefined} />
            <text x={i * bw + bw / 2} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--fg2)" fontWeight={last ? 800 : 500}>{labels[i]}</text>
          </g>
        )
      })}
    </svg>
  )
}

interface LineProps { values: number[]; labels: string[]; color?: string; height?: number; format?: (n: number) => string; title: string }

export function LineChart({ values, labels, color = 'var(--accent)', height = 130, format = (n) => String(Math.round(n)), title }: LineProps) {
  const id = useId()
  const W = 320, padX = 10, padT = 14, padB = 22
  const n = values.length
  const min = Math.min(...values, 0), max = Math.max(1, ...values)
  const x = (i: number) => padX + (n <= 1 ? (W - 2 * padX) / 2 : (i * (W - 2 * padX)) / (n - 1))
  const y = (v: number) => padT + (height - padT - padB) * (1 - (v - min) / (max - min || 1))
  let d = ''
  values.forEach((v, i) => {
    if (i === 0) { d = `M${x(0)},${y(v)}`; return }
    const cx = (x(i - 1) + x(i)) / 2
    d += ` C${cx},${y(values[i - 1])} ${cx},${y(v)} ${x(i)},${y(v)}`
  })
  const area = n > 0 ? `${d} L${x(n - 1)},${height - padB} L${x(0)},${height - padB} Z` : ''
  const step = Math.ceil(n / 7)
  const empty = values.every((v) => v === 0)
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={`${title}: ${values.map((v, i) => `${labels[i]} ${format(v)}`).join(', ')}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".45" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {[0.25, 0.5, 0.75].map((g) => <line key={g} x1={padX} x2={W - padX} y1={padT + (height - padT - padB) * g} y2={padT + (height - padT - padB) * g} stroke="var(--fg3)" strokeOpacity=".3" strokeWidth="1" />)}
      {n > 0 && <path d={area} fill={`url(#${id})`} />}
      {empty && <text x={W / 2} y={height / 2 - 6} textAnchor="middle" fontSize="13" fill="var(--fg2)">Noch keine Daten</text>}
      {n > 0 && <m.path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} style={{ filter: `drop-shadow(0 0 5px ${color})` }} />}
      {n > 0 && <circle cx={x(n - 1)} cy={y(values[n - 1])} r="5" fill="#fff" stroke={color} strokeWidth="2.5" />}
      {labels.map((l, i) => (i % step === 0 || i === n - 1) && <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--fg2)">{l}</text>)}
    </svg>
  )
}
