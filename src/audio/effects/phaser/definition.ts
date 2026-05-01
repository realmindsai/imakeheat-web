// ABOUTME: Phaser EffectDefinition — simple allpass cascade with feedback and wet mix.
// ABOUTME: LFO movement modulates allpass center frequency via shared modulation helpers.

import { register } from '../_internal'
import { advancePhase, lfoSine, lfoTriangle } from '../_shared/mod-core'
import type { EffectDefinition, EffectNode, ModWaveform } from '../types'
import { PhaserPanel } from './panel'

type P = { rateHz: number; depth: number; feedback: number; mix: number; waveform: ModWaveform }

const clamp = (p: P): P => ({
  rateHz: Math.max(0.05, Math.min(12, p.rateHz)),
  depth: Math.max(0, Math.min(1, p.depth)),
  feedback: Math.max(0, Math.min(0.95, p.feedback)),
  mix: Math.max(0, Math.min(1, p.mix)),
  waveform: p.waveform === 'triangle' ? 'triangle' : 'sine',
})

const def: EffectDefinition<'phaser'> = {
  kind: 'phaser',
  displayName: 'Phaser',
  defaultParams: { rateHz: 0.35, depth: 0.5, feedback: 0.25, mix: 0.35, waveform: 'sine' },
  isNeutral: (p) => p.mix < 0.05,
  build(ctx, params): EffectNode<P> {
    const input = ctx.createGain()
    const output = ctx.createGain()

    const dry = ctx.createGain()
    const wet = ctx.createGain()
    const fbIn = ctx.createGain()
    const fbOut = ctx.createGain()

    const s1 = ctx.createBiquadFilter()
    const s2 = ctx.createBiquadFilter()
    const s3 = ctx.createBiquadFilter()
    const s4 = ctx.createBiquadFilter()
    for (const s of [s1, s2, s3, s4]) {
      s.type = 'allpass'
      s.Q.value = 0.8
    }

    input.connect(dry)
    input.connect(fbIn)
    fbIn.connect(s1)
    s1.connect(s2)
    s2.connect(s3)
    s3.connect(s4)
    s4.connect(fbOut)
    fbOut.connect(fbIn)
    s4.connect(wet)

    dry.connect(output)
    wet.connect(output)

    let phase = 0
    const tickSec = 1 / 60
    let state = clamp(params)

    const applyNow = (next: P) => {
      state = clamp(next)
      dry.gain.value = 1 - state.mix
      wet.gain.value = state.mix
      fbOut.gain.value = state.feedback
    }
    applyNow(params)

    const timer = globalThis.setInterval(() => {
      phase = advancePhase(phase, state.rateHz * tickSec)
      const lfo = state.waveform === 'triangle' ? lfoTriangle(phase) : lfoSine(phase)
      const center = 500 + lfo * (state.depth * 450)
      s1.frequency.setTargetAtTime(center, ctx.currentTime, 0.02)
      s2.frequency.setTargetAtTime(center * 1.4, ctx.currentTime, 0.02)
      s3.frequency.setTargetAtTime(center * 2.1, ctx.currentTime, 0.02)
      s4.frequency.setTargetAtTime(center * 3.1, ctx.currentTime, 0.02)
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
        wet.disconnect()
        fbIn.disconnect()
        fbOut.disconnect()
        s1.disconnect()
        s2.disconnect()
        s3.disconnect()
        s4.disconnect()
        output.disconnect()
      },
    }
  },
  Panel: PhaserPanel,
}

register(def)
