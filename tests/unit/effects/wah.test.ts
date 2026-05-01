import { describe, expect, it } from 'vitest'
import { clampWahParams, isWahMode } from '../../../src/audio/effects/wah/definition'

describe('wah definition', () => {
  it('supports wah auto and env modes', () => {
    expect(isWahMode('auto')).toBe(true)
    expect(isWahMode('env')).toBe(true)
  })

  it('clamps base frequency and q', () => {
    const p = clampWahParams({
      mode: 'auto',
      rateHz: 1,
      depth: 0.5,
      q: 0,
      baseFreq: 99999,
      mix: 0.5,
    })
    expect(p.baseFreq).toBeLessThanOrEqual(5000)
    expect(p.q).toBeGreaterThanOrEqual(0.1)
  })
})
