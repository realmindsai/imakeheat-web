import { describe, expect, it } from 'vitest'
import { registry } from '../../../src/audio/effects/registry'

const def = registry.get('phaser')

describe('phaser definition', () => {
  it('is neutral when mix is zero', () => {
    expect(def).toBeDefined()
    expect(def?.isNeutral({
      rateHz: 0.4,
      depth: 0.4,
      feedback: 0.2,
      mix: 0,
      waveform: 'triangle',
    } as never)).toBe(true)
  })
})
