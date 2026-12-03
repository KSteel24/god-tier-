import { useLiveQuery } from 'dexie-react-hooks'
import { Award, Check, Lock } from 'lucide-react'
import { Card, PageHeader } from '../../components/ui/Glass'
import { db } from '../../core/db/db'
import { useDerived } from '../../core/derived'
import { useApp } from '../../core/store'
import { useToday } from '../../core/today'
import { supplementStreak } from '../supplements/stats'
import { achievements } from './achievements'

export default function Achievements() {
  const today = useToday((s) => s.day)
  const settings = useApp((s) => s.settings)
  const der = useDerived()
  const data = useLiveQuery(async () => {
    const [steps, water, sleep, sups, intakes, meals] = await Promise.all([db.steps.toArray(), db.water.toArray(), db.sleep.toArray(), db.supplements.toArray(), db.intakes.toArray(), db.meals.count()])
    const w: Record<string, number> = {}
    water.forEach((e) => { w[e.day] = (w[e.day] ?? 0) + e.ml })
    const sl: Record<string, number> = {}
    sleep.forEach((e) => { sl[e.day] = (sl[e.day] ?? 0) + e.minutes })
    return { steps, water: w, sleep: Object.entries(sl).map(([day, minutes]) => ({ day, minutes })), supStreak: supplementStreak(sups, intakes, today), meals }
  }, [today])
  const list = data ? achievements({ ...data, stepGoal: settings.stepGoal, waterGoal: der.waterGoal, sleepGoal: settings.sleepGoalMin, today }) : []
  const got = list.filter((a) => a.unlocked).length
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Erfolge" back="/profile" />
      <Card className="text-center"><p className="m-0 text-3xl font-black">{got} / {list.length || 6}</p><p className="muted m-0 text-sm">Abzeichen freigeschaltet</p></Card>
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
        {list.map((a) => (
          <li key={a.id} className="glass flex flex-col items-center gap-2 p-4 text-center" style={{ borderRadius: 24, opacity: a.unlocked ? 1 : 0.85 }}>
            <div className="grid h-14 w-14 place-items-center rounded-full" style={{ background: a.unlocked ? 'var(--accent)' : 'var(--field)', color: a.unlocked ? 'var(--on-accent)' : 'var(--fg)' }} aria-hidden="true">{a.unlocked ? <Award size={28} /> : <Lock size={24} />}</div>
            <div className="font-extrabold">{a.title}</div>
            <div className="muted text-xs">{a.desc}</div>
            <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--field)' }}><div className="h-full rounded-full" style={{ width: `${a.progress * 100}%`, background: 'var(--accent)' }} /></div>
            <div className="flex items-center gap-1 text-xs font-bold">{a.unlocked ? <><Check size={14} aria-hidden="true" /> Erreicht</> : `${Math.round(a.progress * 100)} %`}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}
