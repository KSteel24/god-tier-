import { Dumbbell, Footprints, HeartPulse, Trash2 } from 'lucide-react'
import { LineChart } from '../../components/ui/Charts'
import { Btn, Card, Empty, PageHeader } from '../../components/ui/Glass'
import { FlameArt } from '../../components/ui/Icons'
import { Ring } from '../../components/ui/Ring'
import { WEEKDAYS, weekdayIndex } from '../../core/date'
import { db } from '../../core/db/db'
import { useDerived } from '../../core/derived'
import { durText, int, timeText } from '../../core/format'
import { useDaySummary, useRange } from '../../core/summary'
import { Link } from 'react-router-dom'

export default function Burn() {
  const der = useDerived()
  const s = useDaySummary()
  const r = useRange(7)
  const rows: [React.ReactNode, string, number][] = [
    [<HeartPulse key="a" size={20} />, 'Grundumsatz bisher', s.bmrSoFar],
    [<Footprints key="b" size={20} />, 'Schritte', s.stepKcal],
    [<Dumbbell key="c" size={20} />, 'Training', s.workoutKcal],
  ]
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Verbrannt" back="/" />
      <Card className="flex flex-col items-center gap-2 pt-6">
        <Ring value={s.burned / der.tdee} label="Verbrannte Kalorien" valueText={`${int(s.burned)} von ${int(der.tdee)} kcal`} color="#ff6a3d" color2="#ffb347">
          <FlameArt size={64} />
          <div className="tabnum text-4xl font-black leading-none">{int(s.burned)}</div>
          <div className="muted text-sm">kcal bisher</div>
        </Ring>
        <p className="muted m-0 text-center text-sm">Tagesbedarf: {int(der.tdee)} kcal. Der Grundumsatz läuft anteilig mit der Uhrzeit mit.</p>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="m-0 text-lg font-extrabold">Zusammensetzung</h2>
        {rows.map(([icon, label, v]) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl px-4 py-3" style={{ background: 'var(--field)' }}>
            <span aria-hidden="true">{icon}</span><span className="flex-1 font-semibold">{label}</span><strong className="tabnum">{int(v)} kcal</strong>
          </div>
        ))}
        <p className="muted m-0 text-xs">Schritte: 0,5 kcal pro kg und km. Training: MET mal kg mal Stunden.</p>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="m-0 text-lg font-extrabold">Aktivitätskalorien, 7 Tage</h2>
        {r.rows && <LineChart title="Aktivitätskalorien" color="#ff8a4d" values={r.rows.map((x) => Math.round(x.active))} labels={r.rows.map((x) => WEEKDAYS[weekdayIndex(x.day)])} format={(n) => `${int(n)} kcal`} />}
      </Card>
      <Card>
        <div className="mb-2 flex items-center justify-between"><h2 className="m-0 text-lg font-extrabold">Training heute</h2><Link to="/activity" className="btn no-underline">Hinzufügen</Link></div>
        {s.workouts.length === 0 ? <Empty icon={<Dumbbell size={34} />} title="Noch kein Training" text="Trage ein Training ein, um mehr Kalorien zu verbuchen." /> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {s.workouts.map((w) => (
              <li key={w.id} className="flex items-center gap-3 rounded-2xl px-3 py-2" style={{ background: 'var(--field)' }}>
                <div className="flex-1"><div className="font-bold">{w.name}</div><div className="muted text-xs">{timeText(w.ts)}, {durText(w.minutes)}, {int(w.kcal)} kcal</div></div>
                <Btn icon aria-label={`${w.name} löschen`} onClick={() => void db.workouts.delete(w.id!)}><Trash2 size={18} /></Btn>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
