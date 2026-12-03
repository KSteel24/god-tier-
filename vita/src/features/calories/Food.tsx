import { useLiveQuery } from 'dexie-react-hooks'
import { Flame, Plus, Star, Trash2, Utensils } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarChart } from '../../components/ui/Charts'
import { NumberField, Segmented, TextField, Toggle } from '../../components/ui/Controls'
import { Btn, Card, Empty, PageHeader } from '../../components/ui/Glass'
import { Ring } from '../../components/ui/Ring'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import { WEEKDAYS, weekdayIndex } from '../../core/date'
import { db, type Meal, type MealType } from '../../core/db/db'
import { useDerived } from '../../core/derived'
import { int, timeText } from '../../core/format'
import { useApp } from '../../core/store'
import { useDaySummary, useRange } from '../../core/summary'
import { useToday } from '../../core/today'

const TYPES: { v: MealType; t: string }[] = [{ v: 'breakfast', t: 'Früh' }, { v: 'lunch', t: 'Mittag' }, { v: 'dinner', t: 'Abend' }, { v: 'snack', t: 'Snack' }]
const TYPE_NAME: Record<MealType, string> = { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', snack: 'Snacks' }
const guessType = (): MealType => { const h = new Date().getHours(); return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack' }

export default function Food() {
  const der = useDerived()
  const s = useDaySummary()
  const settings = useApp((st) => st.settings)
  const r = useRange(7)
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(false)
  useEffect(() => { if (params.get('add')) { setOpen(true); setParams({}, { replace: true }) } }, [params, setParams])
  const b = s.budget
  const over = b.over
  const grouped = (['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => ({ t, items: s.meals.filter((m) => m.type === t) })).filter((g) => g.items.length)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Ernährung" />
      <Card className="flex flex-col items-center gap-3 pt-6">
        <Ring value={over ? 1 : b.ratioLeft} label="Kalorien übrig" valueText={over ? `${int(-b.remaining)} kcal über dem Ziel` : `${int(b.remaining)} kcal übrig`}
          color={over ? '#ff5d52' : 'var(--accent)'} color2={over ? '#ff9a6a' : 'var(--accent-2)'}>
          <Utensils size={38} aria-hidden="true" />
          <div className="tabnum text-[40px] font-black leading-none" style={over ? { color: 'var(--danger)' } : undefined}>{int(Math.abs(b.remaining))}</div>
          <div className="muted text-sm">{over ? 'kcal zu viel' : 'kcal übrig'}</div>
        </Ring>
        <div className="grid w-full grid-cols-4 items-center gap-1 text-center text-xs" aria-label="Rechnung: Ziel minus gegessen plus Aktivität gleich übrig">
          <div><div className="tabnum text-base font-extrabold">{int(der.goalKcal)}</div><div className="muted">Ziel</div></div>
          <div><div className="tabnum text-base font-extrabold">−{int(s.eaten)}</div><div className="muted">Gegessen</div></div>
          <div><div className="tabnum text-base font-extrabold" style={{ opacity: settings.addActiveToBudget ? 1 : 0.4 }}>+{int(s.active)}</div><div className="muted">Aktivität</div></div>
          <div><div className="tabnum text-base font-extrabold" style={{ color: over ? 'var(--danger)' : 'var(--ok)' }}>={int(b.remaining)}</div><div className="muted">Übrig</div></div>
        </div>
        <div className="w-full">
          <div className="mb-1 flex items-center gap-2"><Flame size={18} aria-hidden="true" style={{ color: over ? 'var(--danger)' : 'var(--accent)' }} /><span className="label flex-1">Gegessen von {int(b.allowance)} kcal</span></div>
          <div className="h-3 overflow-hidden rounded-full" style={{ background: 'var(--field)' }} role="img" aria-label={`${int(s.eaten)} von ${int(b.allowance)} Kilokalorien gegessen`}>
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, (s.eaten / (b.allowance || 1)) * 100)}%`, background: over ? '#ff5d52' : 'linear-gradient(90deg,var(--accent-2),var(--accent))' }} />
          </div>
        </div>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="m-0 text-lg font-extrabold">Letzte 7 Tage</h2>
        {r.rows && <BarChart title="Gegessene Kalorien" color="var(--accent)" color2="var(--accent-2)" goal={der.goalKcal} height={130} values={r.rows.map((x) => x.eaten)} labels={r.rows.map((x) => WEEKDAYS[weekdayIndex(x.day)])} format={(n) => `${int(n)} kcal`} />}
        <p className="muted m-0 text-xs">Gestrichelt: dein Kalorienziel.</p>
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between"><h2 className="m-0 text-lg font-extrabold">Heute gegessen</h2><Btn variant="primary" onClick={() => setOpen(true)}><Plus size={18} /> Eintragen</Btn></div>
        {grouped.length === 0 && s.ready && <Empty icon={<Utensils size={34} />} title="Noch nichts eingetragen" text="Tippe auf Eintragen. Favoriten und letzte Mahlzeiten gehen mit einem Tipp." />}
        {grouped.map((g) => (
          <section key={g.t} aria-label={TYPE_NAME[g.t]}>
            <h3 className="label m-0 mb-1">{TYPE_NAME[g.t]}, {int(g.items.reduce((a, m) => a + m.kcal, 0))} kcal</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {g.items.map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-2xl py-1.5 pl-3 pr-1.5" style={{ background: 'var(--field)' }}>
                  <div className="min-w-0 flex-1"><div className="truncate font-bold">{m.name}</div><div className="muted text-xs">{timeText(m.ts)}{m.protein || m.carbs || m.fat ? `, E ${m.protein ?? 0} K ${m.carbs ?? 0} F ${m.fat ?? 0} g` : ''}</div></div>
                  <strong className="tabnum">{int(m.kcal)}</strong>
                  <Btn icon aria-label={`${m.name} löschen`} onClick={() => void db.meals.delete(m.id!)}><Trash2 size={18} /></Btn>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Card>
      <MealSheet open={open} onClose={() => setOpen(false)} />
    </div>
  )
}

function MealSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const day = useToday((s) => s.day)
  const favs = useLiveQuery(() => db.favorites.toArray(), [])
  const recent = useLiveQuery(async () => {
    const all = await db.meals.orderBy('ts').reverse().limit(60).toArray()
    const seen = new Set<string>(); const out: Meal[] = []
    for (const m of all) { const k = m.name.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(m) } if (out.length >= 6) break }
    return out
  }, [open])
  const [name, setName] = useState(''); const [kcal, setKcal] = useState(300)
  const [type, setType] = useState<MealType>(guessType())
  const [macros, setMacros] = useState(false)
  const [p, setP] = useState(0); const [c, setC] = useState(0); const [f, setF] = useState(0)
  const [fav, setFav] = useState(false)
  useEffect(() => { if (open) setType(guessType()) }, [open])

  const add = async (m: { name: string; kcal: number; protein?: number; carbs?: number; fat?: number; type: MealType }) => {
    await db.meals.add({ day, ts: Date.now(), ...m })
    toast(`${m.name}: ${int(m.kcal)} kcal eingetragen`)
  }
  const save = async () => {
    const n = name.trim()
    if (!n || kcal <= 0) return
    const m = { name: n, kcal, type, ...(macros ? { protein: p, carbs: c, fat: f } : {}) }
    await add(m)
    if (fav) await db.favorites.add(m)
    setName(''); setMacros(false); setFav(false); onClose()
  }
  const chip = (m: { name: string; kcal: number; protein?: number; carbs?: number; fat?: number; type: MealType }, key: string | number, star?: boolean) => (
    <button key={key} className="btn min-h-[44px] px-3 text-sm" onClick={() => { void add({ ...m, type }); onClose() }}>{star && <Star size={14} aria-hidden="true" />}{m.name} · {int(m.kcal)}</button>
  )
  return (
    <Sheet open={open} onClose={onClose} title="Mahlzeit eintragen">
      {!!favs?.length && <div><div className="label mb-1">Favoriten</div><div className="flex flex-wrap gap-2">{favs.map((m) => chip(m, 'f' + m.id, true))}</div></div>}
      {!!recent?.length && <div><div className="label mb-1">Zuletzt</div><div className="flex flex-wrap gap-2">{recent.map((m) => chip(m, 'r' + m.id))}</div></div>}
      <Segmented<MealType> label="Mahlzeit" value={type} onChange={setType} options={TYPES} />
      <TextField label="Name" value={name} onChange={setName} placeholder="z. B. Müsli mit Joghurt" />
      <NumberField label="Kalorien" value={kcal} step={10} max={5000} suffix="kcal" onChange={setKcal} />
      <div className="flex items-center justify-between"><span className="font-bold">Makros angeben</span><Toggle checked={macros} onChange={setMacros} label="Makros angeben" /></div>
      {macros && <div className="grid grid-cols-3 gap-2"><NumberField compact label="Eiweiß" value={p} max={500} suffix="g" onChange={setP} /><NumberField compact label="Kohlenh." value={c} max={800} suffix="g" onChange={setC} /><NumberField compact label="Fett" value={f} max={500} suffix="g" onChange={setF} /></div>}
      <div className="flex items-center justify-between"><span className="font-bold">Als Favorit speichern</span><Toggle checked={fav} onChange={setFav} label="Als Favorit speichern" /></div>
      <Btn variant="primary" disabled={!name.trim() || kcal <= 0} onClick={() => void save()}>Speichern</Btn>
    </Sheet>
  )
}
