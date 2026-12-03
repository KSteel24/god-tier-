import { describe, expect, it } from 'vitest'
import { StepDetector } from './sensor'

function run(det: StepDetector, steps: number, freqHz = 2, sampleHz = 50) {
  const total = (steps / freqHz) * sampleHz
  for (let i = 0; i < total; i++) {
    const t = (i / sampleHz) * 1000
    const z = 9.81 + 4 * Math.sin(2 * Math.PI * freqHz * (i / sampleHz))
    det.push(0, 0, z, t)
  }
}
describe('StepDetector', () => {
  it('counts roughly one step per cycle of a 2 Hz walking signal', () => {
    let n = 0
    run(new StepDetector(() => n++), 20)
    expect(n).toBeGreaterThanOrEqual(17)
    expect(n).toBeLessThanOrEqual(22)
  })
  it('counts nothing for a device lying still', () => {
    let n = 0
    const d = new StepDetector(() => n++)
    for (let i = 0; i < 500; i++) d.push(0, 0, 9.81 + (i % 2) * 0.01, i * 20)
    expect(n).toBe(0)
  })
})
