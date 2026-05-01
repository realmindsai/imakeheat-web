import { describe, expect, it } from 'vitest'

import { advancePhase, lfoTriangle } from '../../../src/audio/effects/_shared/mod-core'

describe('mod-core', () => {
  it('advancePhase wraps into [0, 1)', () => {
    expect(advancePhase(0.9, 0.3)).toBeCloseTo(0.2, 6)
    expect(advancePhase(0.1, -0.3)).toBeCloseTo(0.8, 6)
    expect(advancePhase(0.25, 2.0)).toBeCloseTo(0.25, 6)
  })

  it('lfoTriangle is bounded within [-1, 1]', () => {
    const phases = [0, 0.125, 0.25, 0.5, 0.75, 0.999]
    for (const phase of phases) {
      const value = lfoTriangle(phase)
      expect(value).toBeGreaterThanOrEqual(-1)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})
