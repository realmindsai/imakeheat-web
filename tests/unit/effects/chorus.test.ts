import { describe, expect, it } from 'vitest'
import { registry } from '../../../src/audio/effects/registry'

const def = registry.get('chorus')

describe('chorus definition', () => {
  it('is neutral when mix is zero', () => {
    expect(def).toBeDefined()
    expect(def?.isNeutral({
      rateHz: 1,
      depth: 0.5,
      mix: 0,
      waveform: 'sine',
    } as never)).toBe(true)
  })
})
