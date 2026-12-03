import { BarChart3, ChevronRight, Info, Pencil, Settings, Trophy, User } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../../components/ui/Glass'
import { heightText, weightText } from '../../core/format'
import { useApp } from '../../core/store'

const GOALS = { lose: 'Abnehmen', maintain: 'Gewicht halten', gain: 'Zunehmen' } as const

export default function Profile() {
  const { profile, settings } = useApp()
  const rows = [
    { to: '/body', Icon: BarChart3, t: 'Statistik', s: 'Körperwerte und Verlauf' },
    { to: '/achievements', Icon: Trophy, t: 'Erfolge', s: 'Abzeichen und Serien' },
    { to: '/settings', Icon: Settings, t: 'Einstellungen', s: 'Daten, Ziele, Erinnerungen' },
    { to: '/about', Icon: Info, t: 'Info und Datenschutz', s: 'Wie Vita mit deinen Daten umgeht' },
  ]
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-2 pt-6">
        <div className="relative">
          <div className="grid h-[104px] w-[104px] place-items-center rounded-full border-4" style={{ background: 'var(--glass-strong)', borderColor: 'var(--fg)' }} aria-hidden="true"><User size={56} /></div>
          <Link to="/settings" aria-label="Profil bearbeiten" className="btn iconbtn absolute -bottom-1 -right-1 no-underline"><Pencil size={18} /></Link>
        </div>
        <h1 className="m-0 text-2xl font-black">Dein Profil</h1>
        <p className="muted m-0 text-center text-sm">{profile.age} Jahre, {heightText(profile.heightCm, settings.units)}, {weightText(profile.weightKg, settings.units)}<br />Ziel: {GOALS[profile.goal]}</p>
      </Card>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map(({ to, Icon, t, s }) => (
          <li key={to}>
            <Link to={to} className="glass flex min-h-[64px] items-center gap-3 px-4 no-underline" style={{ borderRadius: 24, color: 'var(--fg)' }}>
              <Icon size={24} aria-hidden="true" /><span className="flex-1"><span className="block font-extrabold">{t}</span><span className="muted block text-xs">{s}</span></span><ChevronRight size={20} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
