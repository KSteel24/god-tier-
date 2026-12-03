import { Download, Droplet, Flame, Footprints, Info, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart } from '../../components/ui/Charts'
import { NumberField, Segmented } from '../../components/ui/Controls'
import { Btn, Card, Empty, Stat } from '../../components/ui/Glass'
import { ShoeIcon } from '../../components/ui/Icons'
import { Ring } from '../../components/ui/Ring'
import { toast } from '../../components/ui/Toast'
import { cmToIn, distanceKm, inToCm } from '../../core/calc'
import { WEEKDAYS, parseDayKey, weekdayIndex } from '../../core/date'
import { db } from '../../core/db/db'
import { useDerived } from '../../core/derived'
import { dec1, distText, int, stepLenText } from '../../core/format'
import { useInstall } from '../../core/install'
import { sensorSupport, startStepSensor } from '../../core/sensor'
import { useApp } from '../../core/store'
import { useDaySummary, useRange } from '../../core/summary'
import { useToday } from '../../core/today'

export default function Home() {
  const day = useToday((s) => s.day)
  const { settings, setSettings } = useApp()
  const der = useDerived()
  const s = useDaySummary()
  const [range, setRange] = useState<7 | 30>(7)
  const r = useRange(range)
  const { units, stepView, stepGoal } = settings
  const setSteps = (n: number, source: 'manual' | 'sensor' = 'manual') => db.steps.put({ day, steps: Math.max(0, Math.round(n)), source })
  const inst = useInstall()

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-3 pt-6">
        <Ring value={s.steps / stepGoal} label="Schritte heute" valueText={`${int(s.steps)} von ${int(stepGoal)}`} color="var(--accent)" color2="var(--accent-2)">
          <ShoeIcon size={44} className="mb-1" />
          <div className="tabnum text-[38px] font-black leading-none" aria-hidden={stepView === 'km'}>{stepView === 'km' ? distText(s.km, units) : int(s.steps)}</div>
          <div className="muted mt-1 text-sm">{stepView === 'km' ? `${int(s.steps)} Schritte` : `von ${int(stepGoal)}`}</div>
          {stepView === 'both' && <div className="mt-1 rounded-full px-3 py-0.5 text-sm font-bold" style={{ background: 'var(--field)' }}>{distText(s.km, units)}</div>}
        </Ring>
        <Segmented<'steps' | 'km' | 'both'> label="Anzeige" value={stepView} onChange={(v) => setSettings({ stepView: v })} options={[{ v: 'steps', t: 'Schritte' }, { v: 'km', t: units === 'metric' ? 'km' : 'mi' }, { v: 'both', t: 'Beides' }]} />
      </Card>

      <Card className="flex flex-col gap-4">
        <div className="flex gap-3">
          <Link to="/burn" className="flex-1 no-underline" style={{ color: 'inherit' }}><Stat icon={<Flame size={22} color="#ff7a3d" />} label="Verbrannt" value={`${int(s.burned)} kcal`} sub="inkl. Grundumsatz" /></Link>
          <Link to="/water" className="flex-1 no-underline" style={{ color: 'inherit' }}><Stat icon={<Droplet size={22} color="#5cc8ff" />} label="Wasser" value={`${int(s.waterMl)} ml`} sub={`Ziel ${int(der.waterGoal)}`} /></Link>
        </div>
        <hr className="m-0 w-full border-0 border-t" style={{ borderColor: 'var(--glass-border)' }} />
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-lg font-extrabold">{range === 7 ? 'Diese Woche' : 'Letzte 30 Tage'}</h2>
          <div className="w-44"><Segmented<7 | 30> label="Zeitraum" value={range} onChange={setRange} options={[{ v: 7, t: 'Woche' }, { v: 30, t: 'Monat' }]} /></div>
        </div>
        {!r.ready ? <div className="h-[130px] animate-pulse rounded-2xl" style={{ background: 'var(--field)' }} /> : r.rows!.every((x) => x.steps === 0) ? (
          <Empty icon={<Footprints size={34} />} title="Noch keine Schritte" text="Trag deine Schritte unten ein oder starte den Sensor." />
        ) : (
          <BarChart title="Schritte" color="var(--accent-2)" color2="var(--accent)" goal={stepView === 'km' ? undefined : stepGoal} height={130}
            values={r.rows!.map((x) => (stepView === 'km' ? distanceKm(x.steps, der.stepLen) : x.steps))}
            labels={r.rows!.map((x) => (range === 7 ? WEEKDAYS[weekdayIndex(x.day)] : String(parseDayKey(x.day).getDate())))}
            format={(n) => (stepView === 'km' ? dec1(n) + ' km' : int(n))} />
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="m-0 text-lg font-extrabold">Schritte eintragen</h2>
        <NumberField label="Heute" value={s.steps} step={100} max={200000} suffix="Schritte" onChange={(n) => void setSteps(n)} />
        <div className="flex gap-2">
          {[500, 1000, 2500].map((n) => <Btn key={n} className="flex-1" onClick={() => void setSteps(s.steps + n)}>+{int(n)}</Btn>)}
        </div>
        <StepLength />
        <Sensor day={day} onAdd={(n) => void db.transaction('rw', db.steps, async () => { const cur = await db.steps.get(day); await db.steps.put({ day, steps: (cur?.steps ?? 0) + n, source: 'sensor' }) })} />
        <NumberField label="Tagesziel" value={stepGoal} step={500} min={1000} max={100000} suffix="Schritte" onChange={(n) => setSettings({ stepGoal: n })} />
        <div className="grid grid-cols-2 gap-2"><Link to="/activity" className="btn no-underline">Training</Link><Link to="/body" className="btn no-underline">Statistik</Link></div>
      </Card>

      {!inst.installed && (inst.canPrompt || inst.ios) && (
        <Card className="flex flex-col gap-2">
          <h2 className="m-0 flex items-center gap-2 text-lg font-extrabold"><Download size={20} aria-hidden="true" /> Als App installieren</h2>
          {inst.ios ? <p className="muted m-0 text-sm">Tippe in Safari auf <strong>Teilen</strong> und dann auf <strong>Zum Home-Bildschirm</strong>. Nur so funktionieren Benachrichtigungen auf dem iPhone.</p>
            : <><p className="muted m-0 text-sm">Offline nutzbar, eigenes Icon, Vollbild.</p><Btn variant="primary" onClick={() => void inst.install()}>Installieren</Btn></>}
        </Card>
      )}
    </div>
  )
}

function StepLength() {
  const { settings, setSettings } = useApp()
  const der = useDerived()
  const imperial = settings.units === 'imperial'
  const shown = imperial ? cmToIn(der.stepLen) : der.stepLen
  return (
    <div className="flex flex-col gap-2">
      <NumberField label={settings.stepLengthCm == null ? 'Schrittlänge (Vorschlag aus Körpergröße)' : 'Schrittlänge (manuell)'} value={Number(shown.toFixed(1))} decimals={1} min={imperial ? 12 : 30} max={imperial ? 50 : 130}
        suffix={imperial ? 'in' : 'cm'} step={imperial ? 0.5 : 1} onChange={(n) => setSettings({ stepLengthCm: imperial ? inToCm(n) : n })} hint="Damit rechnen wir Schritte in Distanz und Kalorien um." />
      {settings.stepLengthCm != null && <Btn onClick={() => { setSettings({ stepLengthCm: null }); toast(`Vorschlag übernommen: ${stepLenText(der.autoStepLen, settings.units)}`) }}>Auto-Vorschlag ({stepLenText(der.autoStepLen, settings.units)}) nutzen</Btn>}
    </div>
  )
}

function Sensor({ onAdd }: { day: string; onAdd: (n: number) => void }) {
  const support = sensorSupport()
  const [on, setOn] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [count, setCount] = useState(0)
  const stop = useRef<null | (() => void)>(null)
  const buf = useRef(0)
  const addRef = useRef(onAdd)
  addRef.current = onAdd
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => { if (buf.current) { addRef.current(buf.current); buf.current = 0 } }, 2000)
    return () => { clearInterval(t); if (buf.current) { addRef.current(buf.current); buf.current = 0 } }
  }, [on])
  useEffect(() => () => stop.current?.(), [])
  const toggle = async () => {
    if (on) { stop.current?.(); stop.current = null; setOn(false); return }
    try {
      setErr(null)
      stop.current = await startStepSensor(() => { buf.current++; setCount((c) => c + 1) })
      setOn(true)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Sensor konnte nicht gestartet werden.') }
  }
  return (
    <div className="rounded-2xl p-3" style={{ background: 'var(--field)' }}>
      <div className="flex items-center gap-3">
        <Smartphone size={22} aria-hidden="true" />
        <div className="flex-1"><div className="font-bold">Schrittzähler (experimentell)</div><div className="muted text-xs">{on ? `Läuft, ${int(count)} Schritte erkannt` : 'Zählt nur, solange die App offen ist.'}</div></div>
      </div>
      {support === 'none'
        ? <p className="m-0 mt-2 flex gap-2 text-sm" role="note"><Info size={18} className="shrink-0" aria-hidden="true" /> Dieses Gerät oder dieser Browser bietet keinen Bewegungssensor. Bitte trage deine Schritte manuell ein.</p>
        : <Btn className="mt-3 w-full" variant={on ? 'glass' : 'primary'} onClick={() => void toggle()}>{on ? 'Stoppen' : 'Zählen starten'}</Btn>}
      {err && <p className="m-0 mt-2 text-sm" role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
    </div>
  )
}
