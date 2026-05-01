import { describe, expect, it } from 'vitest'
import { clampParams } from '../../../src/audio/effects/junoChorus/definition'

describe('juno chorus definition', () => {
  it('clamps color at boundary', () => {
    const p = clampParams({ color: 99 } as never)
    expect(p.color).toBeLessThanOrEqual(1)
  })
})
