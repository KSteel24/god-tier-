import { Download, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { NumberField, Segmented, Toggle } from '../../components/ui/Controls'
import { Btn, Card, PageHeader } from '../../components/ui/Glass'
import { Sheet } from '../../components/ui/Sheet'
import { TimeField } from '../../components/ui/TimeField'
import { toast } from '../../components/ui/Toast'
import { cmToIn, inToCm, kgToLb, lbToKg, type Goal, type Sex } from '../../core/calc'
import { buildBackup, parseBackup, restoreBackup, wipeAll } from '../../core/db/backup'
import { useDerived } from '../../core/derived'
import { int, stepLenText } from '../../core/format'
import { seedDemo, removeDemo } from '../../core/seed'
import { useApp } from '../../core/store'
import { PermissionBlock } from './Reminders'

const LEVELS = ['Kaum aktiv (1,2)', 'Leicht aktiv (1,375)', 'Mäßig aktiv (1,55)', 'Sehr aktiv (1,725)', 'Extrem aktiv (1,9)']

export default function Settings() {
  const app = useApp()
  const { profile, settings, setProfile, setSettings, setReminders } = app
  const der = useDerived()
  const imperial = settings.units === 'imperial'
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<ReturnType<typeof parseBackup> | null>(null)
  const [wipe, setWipe] = useState(false)
  const [busy, setBusy] = useState(false)

  const exportData = async () => {
    const b = await buildBackup({ profile, settings, onboarded: app.onboarded })
    const url = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = `vita-sicherung-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    toast('Sicherung exportiert')
  }
  const pick = async (f?: File) => {
    if (!f) return
    try { setPending(parseBackup(await f.text())) } catch (e) { toast(e instanceof Error ? e.message : 'Import fehlgeschlagen') }
    if (file.current) file.current.value = ''
  }
  const doImport = async () => {
    if (!pending) return
    try {
      await restoreBackup(pending)
      const s = pending.settings as { profile?: typeof profile; settings?: typeof settings; onboarded?: boolean } | null
      if (s) app.replaceAll(s)
      toast('Sicherung eingespielt')
    } catch { toast('Import fehlgeschlagen, bestehende Daten bleiben erhalten') }
    setPending(null)
  }
  const demo = async (on: boolean) => {
    setBusy(true)
    try { if (on) await seedDemo(); else await removeDemo(); setSettings({ demo: on }); toast(on ? 'Demo-Daten geladen' : 'Demo-Daten entfernt') } finally { setBusy(false) }
  }
  const doWipe = async () => { await wipeAll(); app.reset(); setWipe(false); toast('Alles gelöscht') }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Einstellungen" back="/profile" />

      <Card className="flex flex-col gap-4">
        <h2 className="m-0 text-lg font-extrabold">Körperdaten</h2>
        <Segmented<Sex> label="Geschlecht" value={profile.sex} onChange={(sex) => setProfile({ sex })} options={[{ v: 'female', t: 'Weiblich' }, { v: 'male', t: 'Männlich' }, { v: 'diverse', t: 'Divers' }]} />
        <NumberField label="Alter" value={profile.age} min={14} max={99} suffix="Jahre" onChange={(age) => setProfile({ age })} />
        {imperial
          ? <NumberField label="Größe" value={Math.round(cmToIn(profile.heightCm))} min={47} max={91} suffix="in" onChange={(v) => setProfile({ heightCm: inToCm(v) })} />
          : <NumberField label="Größe" value={profile.heightCm} min={120} max={230} suffix="cm" onChange={(heightCm) => setProfile({ heightCm })} />}
        {imperial
          ? <NumberField label="Gewicht" value={Number(kgToLb(profile.weightKg).toFixed(1))} decimals={1} step={1} min={66} max={550} suffix="lb" onChange={(v) => setProfile({ weightKg: lbToKg(v) })} />
          : <NumberField label="Gewicht" value={profile.weightKg} decimals={1} step={0.5} min={30} max={250} suffix="kg" onChange={(weightKg) => setProfile({ weightKg })} />}
        <div><label htmlFor="act" className="label mb-1 block">Aktivitätslevel</label>
          <select id="act" className="field" value={profile.activity} onChange={(e) => setProfile({ activity: Number(e.target.value) })}>{LEVELS.map((l, i) => <option key={l} value={i}>{l}</option>)}</select></div>
        <Segmented<Goal> label="Ziel" value={profile.goal} onChange={(goal) => setProfile({ goal, goalPct: null })} options={[{ v: 'lose', t: 'Abnehmen' }, { v: 'maintain', t: 'Halten' }, { v: 'gain', t: 'Zunehmen' }]} />
        <NumberField label="Anpassung am Tagesbedarf" value={profile.goalPct ?? (profile.goal === 'lose' ? -15 : profile.goal === 'gain' ? 10 : 0)} min={-40} max={40} suffix="%" hint="Standard: −15 % beim Abnehmen, +10 % beim Zunehmen." onChange={(goalPct) => setProfile({ goalPct })} />
        <dl className="m-0 grid grid-cols-3 gap-2 text-center">
          {[['Grundumsatz', der.bmr], ['Tagesbedarf', der.tdee], ['Kalorienziel', der.goalKcal]].map(([k, v]) => <div key={k as string} className="rounded-2xl p-2" style={{ background: 'var(--field)' }}><dd className="m-0 text-lg font-black">{int(v as number)}</dd><dt className="muted text-xs">{k}</dt></div>)}
        </dl>
        <div className="flex items-start justify-between gap-3"><div><div className="font-bold">Aktivität zum Budget addieren</div><div className="muted text-xs">Ziel − Gegessen + Aktivität. Bei höherem Aktivitätslevel zählt ein Teil doppelt, dann besser ausschalten.</div></div><Toggle checked={settings.addActiveToBudget} onChange={(v) => setSettings({ addActiveToBudget: v })} label="Aktivität zum Budget addieren" /></div>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="m-0 text-lg font-extrabold">Ziele und Anzeige</h2>
        <Segmented label="Einheiten" value={settings.units} onChange={(units) => setSettings({ units })} options={[{ v: 'metric', t: 'Metrisch' }, { v: 'imperial', t: 'Imperial' }]} />
        <Segmented label="Darstellung" value={settings.theme} onChange={(theme) => setSettings({ theme })} options={[{ v: 'auto', t: 'Auto' }, { v: 'light', t: 'Hell' }, { v: 'dark', t: 'Dunkel' }]} />
        <NumberField label="Schrittziel" value={settings.stepGoal} step={500} min={1000} max={100000} suffix="Schritte" onChange={(stepGoal) => setSettings({ stepGoal })} />
        <p className="muted m-0 text-sm">Schrittlänge: {stepLenText(der.stepLen, settings.units)} {settings.stepLengthCm == null ? '(Vorschlag)' : '(manuell)'}. Anpassen auf der Startseite.</p>
        <NumberField label="Wasserziel" value={der.waterGoal} step={100} min={500} max={8000} suffix="ml" onChange={(waterGoalMl) => setSettings({ waterGoalMl })} />
        <NumberField label="Glasgröße" value={settings.glassMl} step={50} min={100} max={1000} suffix="ml" onChange={(glassMl) => setSettings({ glassMl })} />
        <NumberField label="Schlafziel" value={settings.sleepGoalMin / 60} decimals={1} step={0.5} min={4} max={12} suffix="h" onChange={(h) => setSettings({ sleepGoalMin: Math.round(h * 60) })} />
        <div className="flex items-center justify-between"><span className="font-bold">Haptisches Feedback</span><Toggle checked={settings.haptics} onChange={(haptics) => setSettings({ haptics })} label="Haptisches Feedback" /></div>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="m-0 text-lg font-extrabold">Erinnerungen</h2>
        <div className="flex items-center justify-between"><span className="font-bold">Wasser</span><Toggle checked={settings.reminders.water.enabled} onChange={(enabled) => setReminders('water', { enabled })} label="Wasser-Erinnerung" /></div>
        {settings.reminders.water.enabled && <>
          <NumberField label="Intervall" value={settings.reminders.water.intervalMin} step={15} min={15} max={480} suffix="min" onChange={(intervalMin) => setReminders('water', { intervalMin })} />
          <div className="grid grid-cols-2 gap-3"><TimeField label="Von" value={settings.reminders.water.from} onChange={(from) => setReminders('water', { from })} /><TimeField label="Bis" value={settings.reminders.water.to} onChange={(to) => setReminders('water', { to })} /></div></>}
        <div className="flex items-center justify-between"><span className="font-bold">Supplements</span><Toggle checked={settings.reminders.supplements.enabled} onChange={(enabled) => setReminders('supplements', { enabled })} label="Supplement-Erinnerung" /></div>
        <div className="flex items-center justify-between"><span className="font-bold">Schlafenszeit</span><Toggle checked={settings.reminders.sleep.enabled} onChange={(enabled) => setReminders('sleep', { enabled })} label="Schlafenszeit-Erinnerung" /></div>
        {settings.reminders.sleep.enabled && <TimeField label="Schlafenszeit" value={settings.reminders.sleep.time} onChange={(time) => setReminders('sleep', { time })} />}
        <PermissionBlock />
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-extrabold">Daten</h2>
        <Btn onClick={() => void exportData()}><Download size={18} /> Als JSON exportieren</Btn>
        <Btn onClick={() => file.current?.click()}><Upload size={18} /> Sicherung importieren</Btn>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Sicherungsdatei wählen" onChange={(e) => void pick(e.target.files?.[0])} />
        <div className="flex items-start justify-between gap-3"><div><div className="font-bold">Demo-Modus</div><div className="muted text-xs">Beispieldaten für 14 Tage. Ausschalten entfernt nur diese.</div></div><Toggle checked={settings.demo} onChange={(v) => !busy && void demo(v)} label="Demo-Modus" /></div>
        <Btn variant="danger" onClick={() => setWipe(true)}><Trash2 size={18} /> Alles löschen</Btn>
      </Card>

      <Sheet open={pending != null} onClose={() => setPending(null)} title="Sicherung einspielen?">
        <p className="m-0">Das ersetzt <strong>alle</strong> aktuellen Daten auf diesem Gerät durch den Inhalt der Datei{pending ? ` (Stand ${new Date(pending.exportedAt).toLocaleDateString('de-DE')})` : ''}.</p>
        <Btn variant="primary" onClick={() => void doImport()}>Ersetzen</Btn><Btn onClick={() => setPending(null)}>Abbrechen</Btn>
      </Sheet>
      <Sheet open={wipe} onClose={() => setWipe(false)} title="Wirklich alles löschen?">
        <p className="m-0">Alle Einträge, Profil und Einstellungen werden von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen. Exportiere vorher eine Sicherung.</p>
        <Btn variant="danger" onClick={() => void doWipe()}>Endgültig löschen</Btn><Btn onClick={() => setWipe(false)}>Abbrechen</Btn>
      </Sheet>
    </div>
  )
}
