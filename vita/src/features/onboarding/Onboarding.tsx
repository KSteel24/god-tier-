import { AnimatePresence, m } from 'framer-motion'
import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Btn, Card } from '../../components/ui/Glass'
import { NumberField, Segmented } from '../../components/ui/Controls'
import { RunnerFigure } from '../../components/ui/Icons'
import { Ring } from '../../components/ui/Ring'
import { bmr, glassCount, goalKcal, stepLengthCm, tdee, waterGoalMl, type Goal, type Sex } from '../../core/calc'
import { int } from '../../core/format'
import { defaultProfile, useApp, type Profile } from '../../core/store'

const LEVELS = [
  ['Kaum aktiv', 'Bürojob, wenig Bewegung'],
  ['Leicht aktiv', '1 bis 3 Trainings pro Woche'],
  ['Mäßig aktiv', '3 bis 5 Trainings pro Woche'],
  ['Sehr aktiv', '6 bis 7 Trainings pro Woche'],
  ['Extrem aktiv', 'Körperliche Arbeit plus Training'],
] as const

export default function Onboarding() {
  const nav = useNavigate()
  const complete = useApp((s) => s.completeOnboarding)
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>(defaultProfile)
  const set = (v: Partial<Profile>) => setP((o) => ({ ...o, ...v }))
  const b = bmr({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age })
  const t = tdee(b, p.activity)
  const g = goalKcal(t, p.goal)
  const total = 4

  const body = [
    <div key="0" className="flex flex-col items-center gap-5 pt-4 text-center">
      <div className="relative" style={{ width: 280, height: 300 }}>
        <div className="absolute left-1/2 top-0 -translate-x-1/2"><Ring value={0.72} size={280} stroke={8} label="Willkommen" color="#fff7e6" color2="#ffe3b0"><span /></Ring></div>
        <div className="absolute left-1/2 top-[30px] -translate-x-1/2"><RunnerFigure size={230} /></div>
        <div className="absolute inset-x-6 bottom-6 h-3 rounded-full" style={{ background: 'rgba(14,20,36,.65)' }} />
      </div>
      <div className="glass px-6 py-5">
        <h1 className="m-0 text-3xl font-black tracking-tight">Vita</h1>
        <p className="muted m-0 mt-2">Schritte, Kalorien, Wasser, Supplements und Schlaf. Ruhig, schnell und komplett privat.</p>
        <p className="m-0 mt-3 flex items-center justify-center gap-2 text-sm font-bold"><ShieldCheck size={18} aria-hidden="true" /> Alle Daten bleiben auf deinem Gerät.</p>
      </div>
    </div>,
    <Card key="1" className="flex flex-col gap-4">
      <h2 className="m-0 text-xl font-extrabold">Über dich</h2>
      <p className="muted m-0 text-sm">Daraus berechnen wir Grundumsatz, Tagesbedarf, Schrittlänge und Wasserziel. Alles bleibt lokal.</p>
      <Segmented<Sex> label="Geschlecht" value={p.sex} onChange={(sex) => set({ sex })} options={[{ v: 'female', t: 'Weiblich' }, { v: 'male', t: 'Männlich' }, { v: 'diverse', t: 'Divers' }]} />
      <NumberField label="Alter" value={p.age} min={14} max={99} onChange={(age) => set({ age })} suffix="Jahre" />
      <NumberField label="Größe" value={p.heightCm} min={120} max={230} onChange={(heightCm) => set({ heightCm })} suffix="cm" />
      <NumberField label="Gewicht" value={p.weightKg} min={30} max={250} step={0.5} decimals={1} onChange={(weightKg) => set({ weightKg })} suffix="kg" />
    </Card>,
    <Card key="2" className="flex flex-col gap-3">
      <h2 className="m-0 text-xl font-extrabold">Aktivität</h2>
      <div role="radiogroup" aria-label="Aktivitätslevel" className="flex flex-col gap-2">
        {LEVELS.map(([name, sub], i) => (
          <button key={name} type="button" role="radio" aria-checked={p.activity === i} onClick={() => set({ activity: i })} className="min-h-[56px] rounded-2xl border px-4 text-left"
            style={{ background: p.activity === i ? 'color-mix(in srgb, var(--accent) 24%, transparent)' : 'var(--field)', borderColor: p.activity === i ? 'var(--accent)' : 'var(--glass-border)' }}>
            <div className="font-bold">{name}</div><div className="muted text-xs">{sub}</div>
          </button>
        ))}
      </div>
      <h2 className="m-0 mt-2 text-xl font-extrabold">Ziel</h2>
      <Segmented<Goal> label="Ziel" value={p.goal} onChange={(goal) => set({ goal })} options={[{ v: 'lose', t: 'Abnehmen' }, { v: 'maintain', t: 'Halten' }, { v: 'gain', t: 'Zunehmen' }]} />
    </Card>,
    <Card key="3" className="flex flex-col gap-3">
      <h2 className="m-0 text-xl font-extrabold">Dein Plan</h2>
      {[
        ['Grundumsatz', `${int(b)} kcal`], ['Tagesbedarf', `${int(t)} kcal`], ['Kalorienziel', `${int(g)} kcal`],
        ['Schrittlänge', `${stepLengthCm(p.sex, p.heightCm).toFixed(1).replace('.', ',')} cm`],
        ['Wasserziel', `${int(waterGoalMl(p.weightKg))} ml (${glassCount(waterGoalMl(p.weightKg), 250)} Gläser)`],
      ].map(([k, v]) => <div key={k} className="flex items-center justify-between rounded-2xl px-4 py-3" style={{ background: 'var(--field)' }}><span className="muted">{k}</span><strong className="tabnum">{v}</strong></div>)}
      <p className="muted m-0 text-xs">Richtwerte nach Mifflin-St Jeor, keine medizinische Beratung. Alles lässt sich später in den Einstellungen ändern.</p>
    </Card>,
  ]

  return (
    <div className="flex min-h-full flex-col gap-4">
      <div className="flex justify-center gap-2" role="progressbar" aria-label="Fortschritt" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1}>
        {Array.from({ length: total }, (_, i) => <span key={i} className="h-2 rounded-full transition-all" style={{ width: i === step ? 28 : 8, background: i <= step ? 'var(--accent)' : 'rgba(255,255,255,.4)' }} />)}
      </div>
      <AnimatePresence mode="wait">
        <m.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }}>{body[step]}</m.div>
      </AnimatePresence>
      <div className="flex gap-2 pb-2">
        {step > 0 && <Btn onClick={() => setStep(step - 1)}>Zurück</Btn>}
        <Btn variant="primary" className="flex-1" onClick={() => { if (step < total - 1) setStep(step + 1); else { complete(p); nav('/', { replace: true }) } }}>
          {step === 0 ? "Los geht's" : step < total - 1 ? 'Weiter' : 'Fertig'}
        </Btn>
      </div>
    </div>
  )
}
