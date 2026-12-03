import { Star } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { haptic } from '../../core/haptics'

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => { haptic(12); onChange(!checked) }}
      className="relative h-[44px] w-[64px] shrink-0 rounded-full border transition-colors"
      style={{ background: checked ? 'var(--accent)' : 'var(--field)', borderColor: 'var(--glass-border)' }}>
      <span className="absolute top-1/2 h-[30px] w-[30px] -translate-y-1/2 rounded-full bg-white shadow transition-all" style={{ left: checked ? 29 : 5 }} />
    </button>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; t: ReactNode; aria?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-2xl p-1" style={{ background: 'var(--field)' }}>
      {options.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={o.v === value} aria-label={o.aria}
          onClick={() => { haptic(8); onChange(o.v) }}
          className="min-h-[44px] flex-1 rounded-xl px-2 text-sm font-bold transition-colors"
          style={o.v === value ? { background: 'var(--accent)', color: 'var(--on-accent)' } : { color: 'var(--fg)' }}>
          {o.t}
        </button>
      ))}
    </div>
  )
}

interface NumProps { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; suffix?: string; decimals?: number; hint?: string; compact?: boolean }

export function NumberField({ label, value, onChange, min = 0, max = 1e7, step = 1, suffix, decimals = 0, hint, compact }: NumProps) {
  const id = useId()
  const fmt = (n: number) => String(Number(n.toFixed(decimals))).replace('.', ',')
  const [txt, setTxt] = useState(fmt(value))
  useEffect(() => {
    const parsed = Number(txt.replace(',', '.'))
    if (parsed !== value) setTxt(fmt(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  const commit = (s: string) => {
    const n = Number(s.replace(',', '.'))
    if (s.trim() !== '' && Number.isFinite(n)) onChange(clamp(n))
  }
  return (
    <div>
      <label htmlFor={id} className="label mb-1 block">{label}</label>
      <div className="flex items-center gap-2">
        {!compact && <button type="button" className="btn iconbtn" aria-label={`${label} verringern`} onClick={() => { haptic(8); onChange(clamp(Number((value - step).toFixed(decimals)))) }}>−</button>}
        <div className="relative flex-1">
          <input id={id} className="field tabnum text-center text-lg font-bold" inputMode="decimal" value={txt}
            onChange={(e) => { setTxt(e.target.value); commit(e.target.value) }}
            onBlur={() => setTxt(fmt(value))} style={suffix ? { paddingRight: compact ? 28 : 44 } : undefined} />
          {suffix && <span className="muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm">{suffix}</span>}
        </div>
        {!compact && <button type="button" className="btn iconbtn" aria-label={`${label} erhöhen`} onClick={() => { haptic(8); onChange(clamp(Number((value + step).toFixed(decimals)))) }}>+</button>}
      </div>
      {hint && <p className="muted m-0 mt-1 text-xs">{hint}</p>}
    </div>
  )
}

export function TextField({ label, value, onChange, placeholder, type = 'text', maxLength = 60 }: { label: string; value: string; onChange: (s: string) => void; placeholder?: string; type?: string; maxLength?: number }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="label mb-1 block">{label}</label>
      <input id={id} type={type} className="field" value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Schlafqualität" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} von 5 Sternen`} className="grid h-11 w-11 place-items-center" onClick={() => { haptic(8); onChange(value === n ? 0 : n) }}>
          <Star size={28} fill={n <= value ? 'var(--accent)' : 'none'} color={n <= value ? 'var(--accent)' : 'var(--fg2)'} />
        </button>
      ))}
    </div>
  )
}
