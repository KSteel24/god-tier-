import { AnimatePresence, m } from 'framer-motion'
import { BellRing, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Banner } from '../../core/notifications/useReminders'

export function Banners({ banners }: { banners: Banner[] }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const shown = banners.filter((b) => !hidden.has(b.id)).slice(0, 2)
  return (
    <div className="mb-3 flex flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {shown.map((b) => (
          <m.div key={b.id} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="glass glass-sm flex items-center gap-2 py-1 pl-4 pr-1" style={{ borderRadius: 999 }}>
            <BellRing size={18} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <Link to={b.to} className="min-h-[44px] flex-1 content-center text-sm font-bold no-underline" style={{ color: 'var(--fg)' }}>{b.text}</Link>
            <button className="btn iconbtn" aria-label="Hinweis ausblenden" onClick={() => setHidden(new Set(hidden).add(b.id))}><X size={18} /></button>
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
