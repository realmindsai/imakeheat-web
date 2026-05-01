// ABOUTME: JUNO Chorus EffectDefinition — chorus voicing with color emphasis control.
// ABOUTME: Shares modulation core behavior but keeps a dedicated slot kind and parameter surface.

import { register } from '../_internal'
import { advancePhase, lfoSine, lfoTriangle } from '../_shared/mod-core'
import type { EffectDefinition, EffectNode, ModWaveform } from '../types'
import { JunoChorusPanel } from './panel'

type P = { rateHz: number; depth: number; mix: number; waveform: ModWaveform; color: number }

export const clampParams = (p: P): P => ({
  rateHz: Math.max(0.05, Math.min(12, p.rateHz)),
  depth: Math.max(0, Math.min(1, p.depth)),
  mix: Math.max(0, Math.min(1, p.mix)),
  waveform: p.waveform === 'triangle' ? 'triangle' : 'sine',
  color: Math.max(0, Math.min(1, p.color)),
})

const def: EffectDefinition<'junoChorus'> = {
  kind: 'junoChorus',
  displayName: 'JUNO Chorus',
  defaultParams: { rateHz: 1.1, depth: 0.55, mix: 0.35, waveform: 'triangle', color: 0.5 },
  isNeutral: (p) => p.mix < 0.05,
  build(ctx, params): EffectNode<P> {
    const input = ctx.createGain()
    const output = ctx.createGain()

    const dry = ctx.createGain()
    const wet = ctx.createGain()

    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    const delay = ctx.createDelay(0.05)

    input.connect(dry)
    input.connect(hp)
    hp.connect(delay)
    delay.connect(wet)

    dry.connect(output)
    wet.connect(output)

    const tickMs = 1 / 60
    let phase = 0
    let state = clampParams(params)

    const applyNow = (next: P) => {
      state = clampParams(next)
      dry.gain.value = 1 - state.mix
      wet.gain.value = state.mix
      hp.frequency.value = 120 + state.color * 1800
    }

    applyNow(params)

    const timer = globalThis.setInterval(() => {
      phase = advancePhase(phase, state.rateHz * tickMs)
      const lfo = state.waveform === 'triangle' ? lfoTriangle(phase) : lfoSine(phase)
      const depthSec = 0.0008 + state.depth * 0.0035
      delay.delayTime.setTargetAtTime(0.013 + lfo * depthSec, ctx.currentTime, 0.02)
    }, tickMs * 1000)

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
        hp.disconnect()
        delay.disconnect()
        wet.disconnect()
        output.disconnect()
      },
    }
  },
  Panel: JunoChorusPanel,
}

register(def)
