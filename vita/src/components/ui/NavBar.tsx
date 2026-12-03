import { Droplet, Home, Moon, Pill, User, Utensils } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { haptic } from '../../core/haptics'

const ITEMS = [
  { to: '/', label: 'Start', Icon: Home, end: true },
  { to: '/food', label: 'Essen', Icon: Utensils },
  { to: '/water', label: 'Wasser', Icon: Droplet },
  { to: '/supplements', label: 'Supplements', Icon: Pill },
  { to: '/sleep', label: 'Schlaf', Icon: Moon },
  { to: '/profile', label: 'Profil', Icon: User },
]

export function NavBar() {
  return (
    <nav aria-label="Hauptnavigation" className="absolute inset-x-3 z-30" style={{ bottom: 'calc(10px + var(--sab))' }}>
      <ul className="glass m-0 flex list-none items-center justify-between p-1.5" style={{ borderRadius: 30, background: 'var(--glass-strong)' }}>
        {ITEMS.map(({ to, label, Icon, end }) => (
          <li key={to} className="flex-1">
            <NavLink to={to} end={end} aria-label={label} onClick={() => haptic(6)} className="relative grid h-[52px] place-items-center rounded-3xl no-underline">
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-0.5 rounded-3xl" style={{ background: 'color-mix(in srgb, var(--accent) 22%, transparent)', boxShadow: '0 0 18px color-mix(in srgb, var(--accent) 45%, transparent), inset 0 0 0 1.5px var(--accent)' }} />}
                  <Icon size={24} strokeWidth={isActive ? 2.6 : 2} style={{ color: isActive ? 'var(--fg)' : 'var(--fg2)', filter: isActive ? 'drop-shadow(0 0 6px var(--accent))' : undefined, position: 'relative' }} />
                  <span className="sr-only">{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
