// ABOUTME: TremoloPan EffectDefinition — one slot with tremolo vs auto-pan mode switch.
// ABOUTME: Uses shared LFO helpers; tremolo modulates both channels equally, pan inversely.

import { register } from '../_internal'
import { advancePhase, lfoSine, lfoTriangle } from '../_shared/mod-core'
import type { EffectDefinition, EffectNode, ModWaveform, TremoloPanMode } from '../types'
import { TremoloPanPanel } from './panel'

type P = { mode: TremoloPanMode; rateHz: number; depth: number; waveform: ModWaveform; stereoPhaseDeg: number; mix: number }

export const gainPairForMode = (mode: TremoloPanMode, lfo: number) => {
  if (mode === 'tremolo') return { left: lfo, right: lfo }
  return { left: lfo, right: -lfo }
}

const clamp = (p: P): P => ({
  mode: p.mode === 'pan' ? 'pan' : 'tremolo',
  rateHz: Math.max(0.05, Math.min(12, p.rateHz)),
  depth: Math.max(0, Math.min(1, p.depth)),
  waveform: p.waveform === 'triangle' ? 'triangle' : 'sine',
  stereoPhaseDeg: Math.max(0, Math.min(180, p.stereoPhaseDeg)),
  mix: Math.max(0, Math.min(1, p.mix)),
})

const def: EffectDefinition<'tremoloPan'> = {
  kind: 'tremoloPan',
  displayName: 'Tremolo/Pan',
  defaultParams: { mode: 'tremolo', rateHz: 4, depth: 0.7, waveform: 'sine', stereoPhaseDeg: 180, mix: 1 },
  isNeutral: (p) => p.mix < 0.05 || p.depth < 0.01,
  build(ctx, params): EffectNode<P> {
    const input = ctx.createGain()
    const output = ctx.createGain()

    const splitter = ctx.createChannelSplitter(2)
    const merger = ctx.createChannelMerger(2)
    const left = ctx.createGain()
    const right = ctx.createGain()
    const dry = ctx.createGain()
    const wet = ctx.createGain()

    input.connect(dry)
    input.connect(splitter)
    splitter.connect(left, 0)
    splitter.connect(right, 1)
    left.connect(merger, 0, 0)
    right.connect(merger, 0, 1)
    merger.connect(wet)
    dry.connect(output)
    wet.connect(output)

    let phase = 0
    const tickSec = 1 / 60
    let state = clamp(params)

    const applyNow = (next: P) => {
      state = clamp(next)
      dry.gain.value = 1 - state.mix
      wet.gain.value = state.mix
    }
    applyNow(params)

    const timer = globalThis.setInterval(() => {
      phase = advancePhase(phase, state.rateHz * tickSec)
      const rightPhase = advancePhase(phase, state.stereoPhaseDeg / 360)
      const wl = state.waveform === 'triangle' ? lfoTriangle(phase) : lfoSine(phase)
      const wrBase = state.waveform === 'triangle' ? lfoTriangle(rightPhase) : lfoSine(rightPhase)
      const { left: lBase } = gainPairForMode(state.mode, wl)
      const lGain = 1 - state.depth + state.depth * ((lBase + 1) / 2)
      const rightSource = state.mode === 'tremolo' ? wrBase : -wrBase
      const rGain = 1 - state.depth + state.depth * ((rightSource + 1) / 2)
      left.gain.setTargetAtTime(lGain, ctx.currentTime, 0.02)
      right.gain.setTargetAtTime(rGain, ctx.currentTime, 0.02)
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
        splitter.disconnect()
        left.disconnect()
        right.disconnect()
        merger.disconnect()
        dry.disconnect()
        wet.disconnect()
        output.disconnect()
      },
    }
  },
  Panel: TremoloPanPanel,
}

register(def)
