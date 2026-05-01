// ABOUTME: Wah EffectDefinition — auto LFO or envelope-like sweep behavior in one slot.
// ABOUTME: Uses bandpass filter with deterministic modulation and bounded parameter clamps.

import { register } from '../_internal'
import { advancePhase, lfoSine } from '../_shared/mod-core'
import type { EffectDefinition, EffectNode, WahMode } from '../types'
import { WahPanel } from './panel'

type P = { mode: WahMode; rateHz: number; depth: number; q: number; baseFreq: number; mix: number }

export const isWahMode = (mode: string): mode is WahMode => mode === 'auto' || mode === 'env'

export const clampWahParams = (p: P): P => ({
  mode: p.mode === 'env' ? 'env' : 'auto',
  rateHz: Math.max(0.05, Math.min(12, p.rateHz)),
  depth: Math.max(0, Math.min(1, p.depth)),
  q: Math.max(0.1, Math.min(20, p.q)),
  baseFreq: Math.max(120, Math.min(5000, p.baseFreq)),
  mix: Math.max(0, Math.min(1, p.mix)),
})

const def: EffectDefinition<'wah'> = {
  kind: 'wah',
  displayName: 'Wah',
  defaultParams: { mode: 'auto', rateHz: 1.2, depth: 0.6, q: 1.2, baseFreq: 650, mix: 0.8 },
  isNeutral: (p) => p.mix < 0.05,
  build(ctx, params): EffectNode<P> {
    const input = ctx.createGain()
    const output = ctx.createGain()

    const dry = ctx.createGain()
    const wet = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'

    input.connect(dry)
    input.connect(filter)
    filter.connect(wet)
    dry.connect(output)
    wet.connect(output)

    const tickSec = 1 / 60
    let phase = 0
    let env = 0
    let state = clampWahParams(params)

    const applyNow = (next: P) => {
      state = clampWahParams(next)
      dry.gain.value = 1 - state.mix
      wet.gain.value = state.mix
      filter.Q.value = state.q
    }
    applyNow(params)

    const timer = globalThis.setInterval(() => {
      phase = advancePhase(phase, state.rateHz * tickSec)
      const lfo = (lfoSine(phase) + 1) / 2
      if (state.mode === 'env') {
        env += (lfo - env) * 0.15
      }
      const sweep = state.mode === 'env' ? env : lfo
      const freq = state.baseFreq + sweep * state.depth * 2200
      filter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.02)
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
        filter.disconnect()
        dry.disconnect()
        wet.disconnect()
        output.disconnect()
      },
    }
  },
  Panel: WahPanel,
}

register(def)
