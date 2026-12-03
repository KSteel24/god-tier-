import { cmToIn, kgToLb, kmToMi } from './calc'

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const int = (n: number) => nf.format(Math.round(n))
export const dec1 = (n: number) => nf1.format(n)
export const dec2 = (n: number) => nf2.format(n)
export type Units = 'metric' | 'imperial'

export const distText = (km: number, u: Units) => (u === 'metric' ? `${dec2(km)} km` : `${dec2(kmToMi(km))} mi`)
export const weightText = (kg: number, u: Units) => (u === 'metric' ? `${dec1(kg)} kg` : `${dec1(kgToLb(kg))} lb`)
export const heightText = (cm: number, u: Units) => {
  if (u === 'metric') return `${int(cm)} cm`
  const inches = cmToIn(cm)
  return `${Math.floor(inches / 12)}′ ${Math.round(inches % 12)}″`
}
export const stepLenText = (cm: number, u: Units) => (u === 'metric' ? `${dec1(cm)} cm` : `${dec1(cmToIn(cm))} in`)

export function durText(min: number): string {
  const m = Math.max(0, Math.round(min))
  const h = Math.floor(m / 60)
  return h > 0 ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`
}

export const timeText = (ts: number) => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
