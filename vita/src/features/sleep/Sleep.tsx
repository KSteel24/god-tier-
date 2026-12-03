import { useLiveQuery } from 'dexie-react-hooks'
import { Moon, Plus, Sunrise, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { BarChart } from '../../components/ui/Charts'
import { NumberField, Stars, TextField, Toggle } from '../../components/ui/Controls'
import { Btn, Card, Empty, PageHeader } from '../../components/ui/Glass'
import { Ring } from '../../components/ui/Ring'
import { Sheet } from '../../components/ui/Sheet'
import { TimeField } from '../../components/ui/TimeField'
import { toast } from '../../components/ui/Toast'
import { sleepDebtMin } from '../../core/calc'
import { WEEKDAYS, dayKey, hm, resolveSleepRange, sleepMinutes, weekdayIndex } from '../../core/date'
import { db } from '../../core/db/db'
import { dec1, durText, timeText } from '../../core/format'
import { useApp } from '../../core/store'
import { useRange } from '../../core/summary'
import { useToday } from '../../core/today'
import { PermissionBlock } from '../profile/Reminders'

export default function Sleep() {
  const today = useToday((s) => s.day)
  const { settings, setSettings, setReminders, sleepStart, setSleepStart } = useApp()
  const goal = settings.sleepGoalMin
  const r = useRange(7)
  const entries = useLiveQuery(() => db.sleep.orderBy('day').reverse().limit(14).toArray(), [])
  const [sheet, setSheet] = useState<null | 'manual' | 'morning'>(null)

  const mins = r.rows?.map((x) => x.sleep) ?? []
  const logged = mins.filter((m) => m > 0)
  const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : 0
  const debt = sleepDebtMin(logged, goal)
  const last = (entries ?? [])[0]
  const lastMin = last ? (entries ?? []).filter((e) => e.day === last.day).reduce((a, e) => a + e.minutes, 0) : 0
  const rem = settings.reminders.sleep

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Schlaf" />
      <Card className="flex flex-col items-center gap-3 pt-6">
        <Ring value={lastMin / goal} label="Letzte Nacht" valueText={`${durText(lastMin)} von ${durText(goal)}`} color="#a493ff" color2="#d9b8ff">
          <Moon size={44} fill="#e6dcff" color="#e6dcff" aria-hidden="true" style={{ filter: 'drop-shadow(0 0 12px #b9a8ff)' }} />
          <div className="tabnum whitespace-nowrap text-[34px] font-black leading-none">{lastMin ? `${Math.floor(lastMin / 60)}:${String(lastMin % 60).padStart(2, '0')}` : '–'}<span className="text-lg"> h</span></div>
          <div className="muted text-sm">Ziel {durText(goal)}</div>
        </Ring>
        {sleepStart == null
          ? <Btn variant="primary" className="w-full" onClick={() => { setSleepStart(Date.now()); toast('Gute Nacht. Schlaf gut!') }}><Moon size={18} /> Gute Nacht</Btn>
          : <div className="flex w-full flex-col gap-2 text-center"><p className="m-0 text-sm font-bold">Gute Nacht seit {timeText(sleepStart)}</p><Btn variant="primary" onClick={() => setSheet('morning')}><Sunrise size={18} /> Guten Morgen</Btn><Btn onClick={() => setSleepStart(null)}>Abbrechen</Btn></div>}
        <Btn className="w-full" onClick={() => setSheet('manual')}><Plus size={18} /> Nachträglich eintragen</Btn>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-extrabold">Letzte 7 Tage</h2>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl p-3" style={{ background: 'var(--field)' }}><div className="text-xl font-black">{logged.length ? durText(avg) : '–'}</div><div className="muted text-xs">Durchschnitt</div></div>
          <div className="rounded-2xl p-3" style={{ background: 'var(--field)' }}><div className="text-xl font-black" style={debt > 0 ? { color: 'var(--danger)' } : undefined}>{durText(debt)}</div><div className="muted text-xs">Schlafschuld</div></div>
        </div>
        {r.rows && logged.length > 0 ? <BarChart title="Schlafdauer in Stunden" color="#a493ff" color2="#6a56d8" goal={goal / 60} height={140} values={mins.map((m) => Number((m / 60).toFixed(2)))} labels={r.rows.map((x) => WEEKDAYS[weekdayIndex(x.day)])} format={(n) => `${dec1(n)} h`} />
          : <Empty icon={<Moon size={34} />} title="Noch keine Nächte" text="Tippe abends auf Gute Nacht oder trage eine Nacht nach." />}
        <NumberField label="Schlafziel" value={goal / 60} step={0.5} min={4} max={12} decimals={1} suffix="h" onChange={(h) => setSettings({ sleepGoalMin: Math.round(h * 60) })} />
      </Card>

      {!!entries?.length && (
        <Card className="flex flex-col gap-2">
          <h2 className="m-0 text-lg font-extrabold">Einträge</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-2 rounded-2xl py-1.5 pl-3 pr-1.5" style={{ background: 'var(--field)' }}>
                <div className="flex-1"><div className="font-bold">{durText(e.minutes)} {e.quality ? <span aria-label={`${e.quality} von 5 Sternen`}>{'★'.repeat(e.quality)}</span> : null}</div>
                  <div className="muted text-xs">{e.day === today ? 'Heute' : e.day}, {timeText(e.bed)} bis {timeText(e.wake)}{e.note ? `, ${e.note}` : ''}</div></div>
                <Btn icon aria-label={`Eintrag vom ${e.day} löschen`} onClick={() => void db.sleep.delete(e.id!)}><Trash2 size={18} /></Btn>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between"><span className="font-bold">Schlafenszeit-Erinnerung</span><Toggle checked={rem.enabled} onChange={(v) => setReminders('sleep', { enabled: v })} label="Schlafenszeit-Erinnerung" /></div>
        {rem.enabled && <><TimeField label="Uhrzeit" value={rem.time} onChange={(v) => setReminders('sleep', { time: v })} /><PermissionBlock /></>}
      </Card>

      <SleepSheet mode={sheet} start={sleepStart} onClose={() => setSheet(null)} onSaved={() => { setSleepStart(null); setSheet(null) }} />
    </div>
  )
}

function SleepSheet({ mode, start, onClose, onSaved }: { mode: null | 'manual' | 'morning'; start: number | null; onClose: () => void; onSaved: () => void }) {
  const [wakeDay, setWakeDay] = useState(dayKey())
  const [bed, setBed] = useState('23:00')
  const [wake, setWake] = useState('07:00')
  const [q, setQ] = useState(0)
  const [note, setNote] = useState('')
  const [key, setKey] = useState<unknown>(null)
  if (mode !== key) {
    setKey(mode)
    if (mode === 'morning') { setWakeDay(dayKey()); setWake(hm(new Date())); setBed(start ? hm(new Date(start)) : '23:00') }
    if (mode === 'manual') { setWakeDay(dayKey()); setBed('23:00'); setWake('07:00') }
    setQ(0); setNote('')
  }
  const range = mode === 'morning' && start ? { bed: new Date(start), wake: new Date() } : resolveSleepRange(wakeDay, bed, wake)
  const minutes = sleepMinutes(range.bed, range.wake)
  const valid = minutes >= 10 && minutes <= 20 * 60
  const save = async () => {
    await db.sleep.add({ day: dayKey(range.wake), bed: range.bed.getTime(), wake: range.wake.getTime(), minutes, quality: q || undefined, note: note.trim() || undefined })
    toast(`${durText(minutes)} Schlaf gespeichert`); onSaved()
  }
  return (
    <Sheet open={mode != null} onClose={onClose} title={mode === 'morning' ? 'Guten Morgen' : 'Schlaf eintragen'}>
      {mode === 'manual' && <TimeField type="date" label="Aufgewacht am" value={wakeDay} onChange={setWakeDay} />}
      {mode === 'manual' && <div className="grid grid-cols-2 gap-3"><TimeField label="Eingeschlafen" value={bed} onChange={setBed} /><TimeField label="Aufgewacht" value={wake} onChange={setWake} /></div>}
      <p className="m-0 text-center text-2xl font-black" aria-live="polite">{valid ? durText(minutes) : 'Zeitraum ungültig'}</p>
      <div><div className="label mb-1">Qualität (optional)</div><Stars value={q} onChange={setQ} /></div>
      <TextField label="Notiz (optional)" value={note} onChange={setNote} maxLength={120} />
      <Btn variant="primary" disabled={!valid} onClick={() => void save()}>Speichern</Btn>
    </Sheet>
  )
}

