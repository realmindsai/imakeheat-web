// ABOUTME: Chorus panel — rate, depth, and mix controls with waveform choice.
// ABOUTME: Uses SliderRow for required relative slider-overlay contract.

import { SliderRow } from '../_slider_row'
import type { ModWaveform, Slot } from '../types'

interface Props {
  slot: Extract<Slot, { kind: 'chorus' }>
  onChange(patch: Partial<{ rateHz: number; depth: number; mix: number; waveform: ModWaveform }>): void
}

export function ChorusPanel({ slot, onChange }: Props) {
  return (
    <>
      <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-rmai-mut">
        waveform
      </div>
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
      <SliderRow
        label="Rate"
        value={slot.params.rateHz}
        min={0.05}
        max={12}
        step={0.01}
        left="slow"
        right="fast"
        onChange={(rateHz) => onChange({ rateHz })}
      />
      <SliderRow
        label="Depth"
        value={slot.params.depth}
        min={0}
        max={1}
        step={0.01}
        left="thin"
        right="wide"
        onChange={(depth) => onChange({ depth })}
        className="mt-2"
      />
      <SliderRow
        label="Mix"
        value={slot.params.mix}
        min={0}
        max={1}
        step={0.01}
        left="dry"
        right="wet"
        onChange={(mix) => onChange({ mix })}
        className="mt-2"
      />
    </>
  )
}
