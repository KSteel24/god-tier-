/** Experimental step counter. Works only while the app is open in the foreground. */
export type SensorKind = 'generic' | 'devicemotion' | 'none'

type AccelCtor = new (o: { frequency: number }) => {
  x: number; y: number; z: number; start(): void; stop(): void
  addEventListener(t: string, f: () => void): void
}

export function sensorSupport(): SensorKind {
  if (typeof window === 'undefined') return 'none'
  if ('Accelerometer' in window) return 'generic'
  if ('DeviceMotionEvent' in window) return 'devicemotion'
  return 'none'
}

/** Peak detector on low-pass filtered acceleration magnitude. Pure and testable. */
export class StepDetector {
  private g = 9.81
  private prev = 0
  private rising = false
  private last = 0
  constructor(private onStep: () => void, private threshold = 1.6, private minGapMs = 280) {}
  push(x: number, y: number, z: number, t: number) {
    const mag = Math.sqrt(x * x + y * y + z * z)
    this.g = this.g * 0.9 + mag * 0.1
    const v = mag - this.g
    if (v > this.prev) this.rising = true
    else if (this.rising && this.prev > this.threshold && t - this.last > this.minGapMs) {
      this.last = t
      this.rising = false
      this.onStep()
    } else if (v < this.prev) this.rising = false
    this.prev = v
  }
}

export async function startStepSensor(onStep: () => void): Promise<() => void> {
  const kind = sensorSupport()
  const det = new StepDetector(onStep)
  if (kind === 'generic') {
    const A = (window as unknown as { Accelerometer: AccelCtor }).Accelerometer
    const s = new A({ frequency: 30 })
    s.addEventListener('reading', () => det.push(s.x, s.y, s.z, performance.now()))
    s.start()
    return () => s.stop()
  }
  if (kind === 'devicemotion') {
    const DM = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }
    if (typeof DM.requestPermission === 'function') {
      const r = await DM.requestPermission()
      if (r !== 'granted') throw new Error('Bewegungssensor wurde nicht freigegeben.')
    }
    const h = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity
      if (a && a.x != null && a.y != null && a.z != null) det.push(a.x, a.y, a.z, performance.now())
    }
    window.addEventListener('devicemotion', h)
    return () => window.removeEventListener('devicemotion', h)
  }
  throw new Error('Dieses Gerät bietet keinen Bewegungssensor.')
}
