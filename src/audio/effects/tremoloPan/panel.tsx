// ABOUTME: Tremolo/Pan panel — mode switch, waveform, and modulation depth/rate controls.
// ABOUTME: Keeps controls in one slot kind per Phase III design.

import { SliderRow } from '../_slider_row'
import type { ModWaveform, Slot, TremoloPanMode } from '../types'

interface Props {
  slot: Extract<Slot, { kind: 'tremoloPan' }>
  onChange(patch: Partial<{ mode: TremoloPanMode; rateHz: number; depth: number; waveform: ModWaveform; stereoPhaseDeg: number; mix: number }>): void
}

export function TremoloPanPanel({ slot, onChange }: Props) {
  return (
    <>
      <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-rmai-mut">mode</div>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onChange({ mode: 'tremolo' })} className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.mode === 'tremolo' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}>tremolo</button>
        <button type="button" onClick={() => onChange({ mode: 'pan' })} className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.mode === 'pan' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}>pan</button>
      </div>
      <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-rmai-mut">waveform</div>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onChange({ waveform: 'sine' })} className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.waveform === 'sine' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}>sine</button>
        <button type="button" onClick={() => onChange({ waveform: 'triangle' })} className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.waveform === 'triangle' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}>tri</button>
      </div>
      <SliderRow label="Rate" value={slot.params.rateHz} min={0.05} max={12} step={0.01} left="slow" right="fast" onChange={(rateHz) => onChange({ rateHz })} />
      <SliderRow label="Depth" value={slot.params.depth} min={0} max={1} step={0.01} left="subtle" right="hard" onChange={(depth) => onChange({ depth })} className="mt-2" />
      <SliderRow label="Stereo" value={slot.params.stereoPhaseDeg} min={0} max={180} step={1} left="mono" right="wide" onChange={(stereoPhaseDeg) => onChange({ stereoPhaseDeg })} className="mt-2" />
      <SliderRow label="Mix" value={slot.params.mix} min={0} max={1} step={0.01} left="dry" right="wet" onChange={(mix) => onChange({ mix })} className="mt-2" />
    </>
  )
}
