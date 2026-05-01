// ABOUTME: Wah panel — auto/env mode with rate, depth, Q, base frequency, and mix controls.
// ABOUTME: Keeps controls deterministic and bounded for stable live/offline behavior.

import { SliderRow } from '../_slider_row'
import type { Slot, WahMode } from '../types'

interface Props {
  slot: Extract<Slot, { kind: 'wah' }>
  onChange(patch: Partial<{ mode: WahMode; rateHz: number; depth: number; q: number; baseFreq: number; mix: number }>): void
}

export function WahPanel({ slot, onChange }: Props) {
  return (
    <>
      <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-rmai-mut">mode</div>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onChange({ mode: 'auto' })} className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.mode === 'auto' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}>auto</button>
        <button type="button" onClick={() => onChange({ mode: 'env' })} className={`rounded border px-2 py-1 font-mono text-[10px] ${slot.params.mode === 'env' ? 'border-rmai-fg text-rmai-fg' : 'border-rmai-stroke text-rmai-mut'}`}>env</button>
      </div>
      <SliderRow label="Rate" value={slot.params.rateHz} min={0.05} max={12} step={0.01} left="slow" right="fast" onChange={(rateHz) => onChange({ rateHz })} />
      <SliderRow label="Depth" value={slot.params.depth} min={0} max={1} step={0.01} left="narrow" right="wide" onChange={(depth) => onChange({ depth })} className="mt-2" />
      <SliderRow label="Q" value={slot.params.q} min={0.1} max={20} step={0.1} left="soft" right="sharp" onChange={(q) => onChange({ q })} className="mt-2" />
      <SliderRow label="Base" value={slot.params.baseFreq} min={120} max={5000} step={1} left="120" right="5000" onChange={(baseFreq) => onChange({ baseFreq })} className="mt-2" />
      <SliderRow label="Mix" value={slot.params.mix} min={0} max={1} step={0.01} left="dry" right="wet" onChange={(mix) => onChange({ mix })} className="mt-2" />
    </>
  )
}
