import { BellOff, BellRing, Info } from 'lucide-react'
import { useState } from 'react'
import { Btn } from '../../components/ui/Glass'
import { toast } from '../../components/ui/Toast'
import { isIos, isStandalone, permission, requestPermission, triggersSupported, type Perm } from '../../core/notifications'

/** Honest permission and limitation notice, shared by water, supplements, sleep and settings. */
export function PermissionBlock() {
  const [perm, setPerm] = useState<Perm>(permission())
  const iosBrowser = isIos() && !isStandalone()
  const ask = async () => {
    const p = await requestPermission()
    setPerm(p)
    toast(p === 'granted' ? 'Benachrichtigungen aktiv' : 'Benachrichtigungen nicht erlaubt')
  }
  return (
    <div className="flex flex-col gap-2 rounded-2xl p-3 text-sm" style={{ background: 'var(--field)' }}>
      <div className="flex items-center gap-2 font-bold">
        {perm === 'granted' ? <BellRing size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}
        {perm === 'granted' ? 'Benachrichtigungen erlaubt' : perm === 'denied' ? 'Benachrichtigungen blockiert' : perm === 'unsupported' ? 'Nicht verfügbar' : 'Noch nicht erlaubt'}
      </div>
      {perm === 'default' && !iosBrowser && <Btn variant="primary" onClick={() => void ask()}>Benachrichtigungen erlauben</Btn>}
      {perm === 'denied' && <p className="muted m-0">Erlaube sie in den Browser- oder System-Einstellungen für diese Seite.</p>}
      {iosBrowser && <p className="m-0 flex gap-2"><Info size={18} className="shrink-0" aria-hidden="true" /> Auf dem iPhone gehen Mitteilungen nur, wenn Vita zum Home-Bildschirm hinzugefügt ist (ab iOS 16.4): Teilen, dann Zum Home-Bildschirm.</p>}
      <p className="muted m-0">
        Ohne Server gibt es keine garantierten Hintergrund-Erinnerungen. Vita erinnert, solange die App offen oder im Hintergrund aktiv ist, zeigt beim Öffnen ein Banner mit Offenem und setzt ein Symbol-Badge.
        {triggersSupported() ? ' Dein Browser unterstützt zusätzlich geplante Mitteilungen (experimentell).' : ''}
      </p>
    </div>
  )
}
