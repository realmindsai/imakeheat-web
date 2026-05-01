import { describe, expect, it } from 'vitest'
import { gainPairForMode } from '../../../src/audio/effects/tremoloPan/definition'

describe('tremoloPan definition', () => {
  it('supports tremolo and pan mode gain shaping', () => {
    const trem = gainPairForMode('tremolo', 0.5)
    const pan = gainPairForMode('pan', 0.5)
    expect(trem.left).toBeCloseTo(trem.right, 6)
    expect(pan.left).not.toBeCloseTo(pan.right, 6)
  })
})
