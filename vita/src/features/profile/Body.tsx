import { Droplet, Flame, Heart, HeartPulse } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { LineChart } from '../../components/ui/Charts'
import { Segmented } from '../../components/ui/Controls'
import { Card, PageHeader } from '../../components/ui/Glass'
import { BodyFigure } from '../../components/ui/Icons'
import { distanceKm } from '../../core/calc'
import { parseDayKey } from '../../core/date'
import { useDerived } from '../../core/derived'
import { dec1, int } from '../../core/format'
import { useApp } from '../../core/store'
import { useRange } from '../../core/summary'

type Metric = 'steps' | 'eaten' | 'water' | 'sleep'

function bmiLabel(b: number) {
  return b < 18.5 ? 'Untergewicht' : b < 25 ? 'Normalbereich' : b < 30 ? 'Übergewicht' : 'Adipositas'
}

export default function Body() {
  const profile = useApp((s) => s.profile)
  const der = useDerived()
  const [metric, setMetric] = useState<Metric>('steps')
  const r = useRange(14)
  const bmi = profile.weightKg / (profile.heightCm / 100) ** 2
  const cfg: Record<Metric, { title: string; color: string; get: (x: NonNullable<typeof r.rows>[number]) => number; fmt: (n: number) => string }> = {
    steps: { title: 'Schritte', color: '#6fd0ff', get: (x) => x.steps, fmt: (n) => int(n) },
    eaten: { title: 'Kalorien gegessen', color: '#5fe3a1', get: (x) => x.eaten, fmt: (n) => `${int(n)} kcal` },
    water: { title: 'Wasser', color: '#5cc8ff', get: (x) => x.water, fmt: (n) => `${int(n)} ml` },
    sleep: { title: 'Schlaf in Stunden', color: '#a493ff', get: (x) => Number((x.sleep / 60).toFixed(1)), fmt: (n) => `${dec1(n)} h` },
  }
  const c = cfg[metric]
  const avg = r.rows ? r.rows.reduce((a, x) => a + c.get(x), 0) / r.rows.length : 0
  const km = r.rows ? r.rows.reduce((a, x) => a + distanceKm(x.steps, der.stepLen), 0) : 0

  const Bubble = ({ pos, icon, label, value }: { pos: string; icon: ReactNode; label: string; value: string }) => (
    <div className={`glass absolute grid place-items-center text-center ${pos}`} style={{ width: 92, height: 92, borderRadius: '50%', padding: 6 }}>
      <div aria-hidden="true">{icon}</div><div className="tabnum text-sm font-extrabold leading-tight">{value}</div><div className="muted text-[11px] leading-tight">{label}</div>
    </div>
  )
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Körper und Statistik" back="/profile" />
      <Card className="relative flex justify-center" style={{ height: 330 }}>
        <BodyFigure height={280} />
        <Bubble pos="left-2 top-6" icon={<Flame size={18} color="#ff7a3d" />} label="Grundumsatz" value={`${int(der.bmr)}`} />
        <Bubble pos="right-2 top-6" icon={<HeartPulse size={18} color="#ff9bb0" />} label={bmiLabel(bmi)} value={`BMI ${dec1(bmi)}`} />
        <Bubble pos="left-2 bottom-8" icon={<Droplet size={18} color="#5cc8ff" />} label="Wasserziel ml" value={int(der.waterGoal)} />
        <Bubble pos="right-2 bottom-8" icon={<Heart size={18} color="#ffd24a" />} label="Tagesbedarf" value={`${int(der.tdee)}`} />
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-extrabold">Verlauf, 14 Tage</h2>
        <Segmented<Metric> label="Messwert" value={metric} onChange={setMetric} options={[{ v: 'steps', t: 'Schritte' }, { v: 'eaten', t: 'Essen' }, { v: 'water', t: 'Wasser' }, { v: 'sleep', t: 'Schlaf' }]} />
        {r.rows && <LineChart title={c.title} color={c.color} height={150} values={r.rows.map(c.get)} labels={r.rows.map((x) => String(parseDayKey(x.day).getDate()))} format={c.fmt} />}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl p-3" style={{ background: 'var(--field)' }}><div className="text-xl font-black">{c.fmt(avg)}</div><div className="muted text-xs">Ø pro Tag</div></div>
          <div className="rounded-2xl p-3" style={{ background: 'var(--field)' }}><div className="text-xl font-black">{dec1(km)} km</div><div className="muted text-xs">Distanz gesamt</div></div>
        </div>
        <p className="muted m-0 text-xs">BMI ist nur ein grober Richtwert und keine medizinische Bewertung.</p>
      </Card>
    </div>
  )
}
