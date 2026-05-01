// ABOUTME: Chorus EffectDefinition — lightweight modulated-delay chorus with dry/wet mix.
// ABOUTME: Uses deterministic phase modulation from mod-core and smooth live param updates.

import { register } from '../_internal'
import { advancePhase, lfoSine, lfoTriangle } from '../_shared/mod-core'
import type { EffectDefinition, EffectNode, ModWaveform } from '../types'
import { ChorusPanel } from './panel'

type P = { rateHz: number; depth: number; mix: number; waveform: ModWaveform }

const clamp = (p: P): P => ({
  rateHz: Math.max(0.05, Math.min(12, p.rateHz)),
  depth: Math.max(0, Math.min(1, p.depth)),
  mix: Math.max(0, Math.min(1, p.mix)),
  waveform: p.waveform === 'triangle' ? 'triangle' : 'sine',
})

const def: EffectDefinition<'chorus'> = {
  kind: 'chorus',
  displayName: 'Chorus',
  defaultParams: { rateHz: 0.8, depth: 0.45, mix: 0.3, waveform: 'sine' },
  isNeutral: (p) => p.mix < 0.05,
  build(ctx, params): EffectNode<P> {
    const input = ctx.createGain()
    const output = ctx.createGain()

    const dry = ctx.createGain()
    const wet = ctx.createGain()

    const delay = ctx.createDelay(0.05)
    const feedback = ctx.createGain()

    input.connect(dry)
    input.connect(delay)
    delay.connect(feedback)
    feedback.connect(delay)
    delay.connect(wet)

    dry.connect(output)
    wet.connect(output)

    let phase = 0
    const sampleRate = ctx.sampleRate
    const tickMs = 1 / 60

    let state = clamp(params)
    const applyNow = (next: P) => {
      state = clamp(next)
      dry.gain.value = 1 - state.mix
      wet.gain.value = state.mix
      feedback.gain.value = 0.1 + state.depth * 0.2
    }

    applyNow(params)

    const timer = globalThis.setInterval(() => {
      phase = advancePhase(phase, state.rateHz * tickMs)
      const lfo = state.waveform === 'triangle' ? lfoTriangle(phase) : lfoSine(phase)
      const depthSec = (0.001 + state.depth * 0.004) * Math.max(22050, sampleRate) / sampleRate
      const baseSec = 0.014
      delay.delayTime.setTargetAtTime(baseSec + lfo * depthSec, ctx.currentTime, 0.02)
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
        delay.disconnect()
        feedback.disconnect()
        wet.disconnect()
        output.disconnect()
      },
    }
  },
  Panel: ChorusPanel,
}

register(def)
