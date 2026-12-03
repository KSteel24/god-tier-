import { AnimatePresence, m } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const host = typeof document !== 'undefined' ? document.getElementById('overlay') : null
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); prev?.focus?.() }
  }, [open, onClose])
  if (!host) return null
  return createPortal(
    <AnimatePresence>
      {open && (
        <m.div className="absolute inset-0 z-40 flex items-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ pointerEvents: 'auto' }}>
          <div className="absolute inset-0" style={{ background: 'rgba(3,6,18,.55)' }} onClick={onClose} aria-hidden="true" />
          <m.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
            className="glass scroll relative w-full outline-none" style={{ borderRadius: '32px 32px 0 0', maxHeight: '88%', padding: '20px 20px calc(24px + var(--sab))', background: 'var(--glass-strong)' }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 320 }}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="m-0 text-xl font-extrabold">{title}</h2>
              <button className="btn iconbtn" aria-label="Schließen" onClick={onClose}><X size={20} /></button>
            </div>
            <div className="flex flex-col gap-4">{children}</div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    host,
  )
}
