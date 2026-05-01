// ABOUTME: Flanger EffectDefinition — short modulated delay with feedback and dry/wet blend.
// ABOUTME: Reuses modulation core for deterministic LFO updates.

import { register } from '../_internal'
import { advancePhase, lfoSine, lfoTriangle } from '../_shared/mod-core'
import type { EffectDefinition, EffectNode, ModWaveform } from '../types'
import { FlangerPanel } from './panel'

type P = { rateHz: number; depth: number; feedback: number; mix: number; waveform: ModWaveform }

const clamp = (p: P): P => ({
  rateHz: Math.max(0.05, Math.min(12, p.rateHz)),
  depth: Math.max(0, Math.min(1, p.depth)),
  feedback: Math.max(0, Math.min(0.95, p.feedback)),
  mix: Math.max(0, Math.min(1, p.mix)),
  waveform: p.waveform === 'triangle' ? 'triangle' : 'sine',
})

const def: EffectDefinition<'flanger'> = {
  kind: 'flanger',
  displayName: 'Flanger',
  defaultParams: { rateHz: 0.4, depth: 0.4, feedback: 0.3, mix: 0.35, waveform: 'triangle' },
  isNeutral: (p) => p.mix < 0.05,
  build(ctx, params): EffectNode<P> {
    const input = ctx.createGain()
    const output = ctx.createGain()
    const dry = ctx.createGain()
    const wet = ctx.createGain()
    const delay = ctx.createDelay(0.02)
    const fb = ctx.createGain()

    input.connect(dry)
    input.connect(delay)
    delay.connect(fb)
    fb.connect(delay)
    delay.connect(wet)
    dry.connect(output)
    wet.connect(output)

    let phase = 0
    const tickSec = 1 / 60
    let state = clamp(params)

    const applyNow = (next: P) => {
      state = clamp(next)
      dry.gain.value = 1 - state.mix
      wet.gain.value = state.mix
      fb.gain.value = state.feedback
    }
    applyNow(params)

    const timer = globalThis.setInterval(() => {
      phase = advancePhase(phase, state.rateHz * tickSec)
      const lfo = state.waveform === 'triangle' ? lfoTriangle(phase) : lfoSine(phase)
      delay.delayTime.setTargetAtTime(0.003 + lfo * (state.depth * 0.0025), ctx.currentTime, 0.02)
    }, tickSec * 1000)

    return {
      input,
      output,
      apply(p) {
        applyNow(p)
      },
      dispose() {
        clearInterval(timer)
        input.disconnect()
        dry.disconnect()
        delay.disconnect()
        fb.disconnect()
        wet.disconnect()
        output.disconnect()
      },
    }
  },
  Panel: FlangerPanel,
}

register(def)
