import { ChevronLeft } from 'lucide-react'
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { haptic } from '../../core/haptics'

export function Card({ className = '', ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`glass p-5 ${className}`} {...p} />
}

export function PageHeader({ title, back, right }: { title: string; back?: boolean | string; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="glass glass-sm mb-4 flex items-center gap-2 px-3 py-2" style={{ borderRadius: 999 }}>
      {back && (
        <button className="btn iconbtn" aria-label="Zurück" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
          <ChevronLeft size={22} />
        </button>
      )}
      <h1 className="m-0 flex-1 px-2 text-[19px] font-extrabold tracking-tight">{title}</h1>
      {right}
    </header>
  )
}

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'glass' | 'danger'; icon?: boolean }
export function Btn({ variant = 'glass', icon, className = '', onClick, ...p }: BtnProps) {
  const v = variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : ''
  return <button type="button" className={`btn ${v} ${icon ? 'iconbtn' : ''} ${className}`} onClick={(e) => { haptic(8); onClick?.(e) }} {...p} />
}

export function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      <div className="opacity-80" aria-hidden="true">{icon}</div>
      <p className="m-0 font-bold">{title}</p>
      <p className="muted m-0 max-w-[260px] text-sm">{text}</p>
    </div>
  )
}

export function Stat({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ background: 'var(--field)' }} aria-hidden="true">{icon}</div>
      <div className="min-w-0">
        <div className="label">{label}</div>
        <div className="tabnum truncate text-lg font-extrabold leading-tight">{value}</div>
        {sub && <div className="muted text-xs">{sub}</div>}
      </div>
    </div>
  )
}
