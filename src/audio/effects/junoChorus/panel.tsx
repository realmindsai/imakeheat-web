// ABOUTME: JUNO Chorus panel — full parameter controls including color voicing.
// ABOUTME: Uses SliderRow and button controls consistent with existing slot panel behavior.

import { SliderRow } from '../_slider_row'
import type { ModWaveform, Slot } from '../types'

interface Props {
  slot: Extract<Slot, { kind: 'junoChorus' }>
  onChange(patch: Partial<{ rateHz: number; depth: number; mix: number; waveform: ModWaveform; color: number }>): void
}

export function JunoChorusPanel({ slot, onChange }: Props) {
  return (
    <>
      <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-rmai-mut">waveform</div>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange({ waveform: 'sine' })}
          className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.waveform === 'sine' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}
        >
          sine
        </button>
        <button
          type="button"
          onClick={() => onChange({ waveform: 'triangle' })}
          className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.waveform === 'triangle' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}
        >
          tri
        </button>
      </div>
      <SliderRow label="Rate" value={slot.params.rateHz} min={0.05} max={12} step={0.01} left="slow" right="fast" onChange={(rateHz) => onChange({ rateHz })} />
      <SliderRow label="Depth" value={slot.params.depth} min={0} max={1} step={0.01} left="light" right="deep" onChange={(depth) => onChange({ depth })} className="mt-2" />
      <SliderRow label="Color" value={slot.params.color} min={0} max={1} step={0.01} left="warm" right="bright" onChange={(color) => onChange({ color })} className="mt-2" />
      <SliderRow label="Mix" value={slot.params.mix} min={0} max={1} step={0.01} left="dry" right="wet" onChange={(mix) => onChange({ mix })} className="mt-2" />
    </>
  )
}
