import { useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { NumberField, Toggle } from '../../components/ui/Controls'
import { Btn, Card, Empty, PageHeader } from '../../components/ui/Glass'
import { GlassSlot, WaterGlass } from '../../components/ui/Icons'
import { Ring } from '../../components/ui/Ring'
import { toast } from '../../components/ui/Toast'
import { glassCount } from '../../core/calc'
import { db } from '../../core/db/db'
import { useDerived } from '../../core/derived'
import { haptic } from '../../core/haptics'
import { int, timeText } from '../../core/format'
import { useApp } from '../../core/store'
import { useDaySummary } from '../../core/summary'
import { useToday } from '../../core/today'
import { PermissionBlock } from '../profile/Reminders'
import { Droplet } from 'lucide-react'
import { TimeField } from '../../components/ui/TimeField'

export default function Water() {
  const day = useToday((s) => s.day)
  const { settings, setSettings, setReminders } = useApp()
  const der = useDerived()
  const s = useDaySummary()
  const [custom, setCustom] = useState(150)
  const goal = der.waterGoal
  const glasses = glassCount(goal, settings.glassMl)
  const filled = Math.floor(s.waterMl / settings.glassMl)
  const slots = Math.min(glasses, 16)
  const add = async (ml: number) => {
    await db.water.add({ day, ts: Date.now(), ml })
    haptic([10, 40, 10])
    if (s.waterMl < goal && s.waterMl + ml >= goal) toast('Tagesziel erreicht!')
  }
  const undo = async () => { const last = s.water[s.water.length - 1]; if (last) await db.water.delete(last.id!) }
  const w = settings.reminders.water

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Wasser" />
      <Card className="flex flex-col items-center gap-2 pt-6">
        <Ring value={s.waterMl / goal} label="Wasser heute" valueText={`${int(s.waterMl)} von ${int(goal)} Milliliter`} color="#5cc8ff" color2="#9be7ff">
          <Droplet size={40} fill="#7fd6ff" color="#bff0ff" aria-hidden="true" />
          <div className="tabnum text-4xl font-black leading-none">{int(s.waterMl)}</div>
          <div className="muted text-sm">von {int(goal)} ml</div>
        </Ring>
        <div className="-mt-1"><WaterGlass level={Math.min(1, s.waterMl / goal)} size={170} /></div>
        <div className="flex flex-wrap justify-center gap-1.5" role="img" aria-label={`${filled} von ${glasses} Gläsern getrunken`}>
          {Array.from({ length: slots }, (_, i) => <GlassSlot key={i} filled={i < filled} />)}
          {glasses > slots && <span className="muted self-center text-sm">+{glasses - slots}</span>}
        </div>
        <div className="mt-1 flex items-center gap-4">
          <Btn icon aria-label="Letztes Glas rückgängig" onClick={() => void undo()} disabled={!s.water.length}><Minus size={20} /></Btn>
          <button aria-label={`${settings.glassMl} Milliliter trinken`} onClick={() => void add(settings.glassMl)} className="grid h-[72px] w-[72px] place-items-center rounded-full border-0 transition-transform active:scale-95" style={{ background: 'var(--accent)', color: 'var(--on-accent)', boxShadow: '0 0 28px var(--accent)' }}>
            <Plus size={36} strokeWidth={3} />
          </button>
          <div className="w-11 text-center text-xs font-bold">{settings.glassMl} ml</div>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-extrabold">Eigene Menge</h2>
        <NumberField label="Menge" value={custom} step={50} min={10} max={2000} suffix="ml" onChange={setCustom} />
        <Btn onClick={() => void add(custom)}>{custom} ml eintragen</Btn>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-extrabold">Heute getrunken</h2>
        {s.water.length === 0 ? <Empty icon={<Droplet size={34} />} title="Noch nichts getrunken" text="Tippe auf Plus, sobald du ein Glas getrunken hast." /> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {[...s.water].reverse().map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-2xl py-1.5 pl-4 pr-1.5" style={{ background: 'var(--field)' }}>
                <span className="flex-1 font-bold">{e.ml} ml</span><span className="muted text-sm">{timeText(e.ts)}</span>
                <Btn icon aria-label={`${e.ml} ml um ${timeText(e.ts)} löschen`} onClick={() => void db.water.delete(e.id!)}><Trash2 size={18} /></Btn>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-extrabold">Ziel und Erinnerung</h2>
        <NumberField label="Tagesziel" value={goal} step={100} min={500} max={8000} suffix="ml" hint={`Vorschlag: 35 ml pro kg = ${int(der.autoWater)} ml`} onChange={(n) => setSettings({ waterGoalMl: n })} />
        {settings.waterGoalMl != null && <Btn onClick={() => setSettings({ waterGoalMl: null })}>Vorschlag nutzen</Btn>}
        <NumberField label="Glasgröße" value={settings.glassMl} step={50} min={100} max={1000} suffix="ml" onChange={(n) => setSettings({ glassMl: n })} />
        <div className="flex items-center justify-between"><span className="font-bold">Wasser-Erinnerung</span><Toggle checked={w.enabled} onChange={(v) => setReminders('water', { enabled: v })} label="Wasser-Erinnerung" /></div>
        {w.enabled && (
          <>
            <NumberField label="Intervall" value={w.intervalMin} step={15} min={15} max={480} suffix="min" onChange={(n) => setReminders('water', { intervalMin: n })} />
            <div className="grid grid-cols-2 gap-3"><TimeField label="Von" value={w.from} onChange={(v) => setReminders('water', { from: v })} /><TimeField label="Bis" value={w.to} onChange={(v) => setReminders('water', { to: v })} /></div>
            <p className="muted m-0 text-sm">Pausiert automatisch, sobald das Tagesziel erreicht ist.</p>
          </>
        )}
        {w.enabled && <PermissionBlock />}
      </Card>
    </div>
  )
}
