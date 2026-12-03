import { AnimatePresence, m } from 'framer-motion'
import { create } from 'zustand'

interface T { msg: string | null; show: (m: string) => void }
let timer: ReturnType<typeof setTimeout> | undefined
export const useToast = create<T>((set) => ({
  msg: null,
  show: (m) => { clearTimeout(timer); set({ msg: m }); timer = setTimeout(() => set({ msg: null }), 3200) },
}))
export const toast = (m: string) => useToast.getState().show(m)

export function Toaster() {
  const msg = useToast((s) => s.msg)
  return (
    <div className="pointer-events-none absolute inset-x-0 z-50 flex justify-center px-4" style={{ bottom: 'calc(92px + var(--sab))' }} role="status" aria-live="polite">
      <AnimatePresence>
        {msg && (
          <m.div key={msg} className="glass glass-sm px-4 py-3 text-sm font-bold" style={{ background: 'var(--glass-strong)' }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}>{msg}</m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
