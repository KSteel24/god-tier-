import { m } from 'framer-motion'
import { useId, type ReactNode } from 'react'

interface Props {
  value: number // 0..1
  size?: number
  stroke?: number
  color?: string
  color2?: string
  label: string
  valueText?: string
  children?: ReactNode
}

/** Glowing progress ring. Animates on mount and on value change. */
export function Ring({ value, size = 232, stroke = 16, color = 'var(--accent)', color2, label, valueText, children }: Props) {
  const id = useId()
  const v = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
  const c = size / 2
  const r = c - stroke / 2 - 12
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} aria-valuetext={valueText}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={color2 ?? color} /><stop offset="1" stopColor={color} /></linearGradient>
        </defs>
        <circle cx={c} cy={c} r={r + 11} fill="none" stroke="rgba(255,255,255,.38)" strokeWidth="1.5" />
        <circle cx={c} cy={c} r={r - stroke / 2 - 6} fill="var(--glass-strong)" opacity=".55" />
        <g transform={`rotate(-90 ${c} ${c})`}>
          <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth={stroke} />
          <m.circle cx={c} cy={c} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 9px ${color})` }}
            initial={{ pathLength: 0 }} animate={{ pathLength: v }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
          {v > 0.01 && (
            <m.g initial={{ rotate: 0 }} animate={{ rotate: v * 360 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}>
              <circle cx={c} cy={c} r={r} fill="none" />
              <circle cx={c + r} cy={c} r={stroke / 2 + 2} fill="#fff" opacity=".95" style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
            </m.g>
          )}
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ padding: stroke + 22 }}>{children}</div>
    </div>
  )
}
