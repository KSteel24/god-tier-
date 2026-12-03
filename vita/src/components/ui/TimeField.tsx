import { useId } from 'react'

export function TimeField({ label, value, onChange, type = 'time' }: { label: string; value: string; onChange: (v: string) => void; type?: 'time' | 'date' }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="label mb-1 block">{label}</label>
      <input id={id} type={type} className="field tabnum text-lg font-bold" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
    </div>
  )
}
