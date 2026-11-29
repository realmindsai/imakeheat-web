# Vinyl & Cassette Effects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `303 VinylSim`, `404 VinylSim`, and `Cassette Sim` as real pedalboard effects with deterministic worklet DSP, labeled control panels, and unit/integration/e2e coverage.

**Architecture:** Build three new slot kinds on top of the existing effect registry. Each effect gets its own `definition.ts`, `panel.tsx`, and `AudioWorkletProcessor`. Shared vintage primitives live in one helper module so deterministic noise, wow/flutter, filtering, and soft saturation behave the same in live preview and offline render. The chain model stays honest: wow/flutter and noise live inside each slot's worklet, not in the global pitch path.

**Tech Stack:** TypeScript, React 18, Zustand, Web Audio API + AudioWorklet, Vite, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-05-01_vinyl-cassette-effects_design.md`
**Baseline:** current pedalboard implementation on `main`; verify with `npm run typecheck && npm test`.

---

## File Structure

```text
src/audio/effects/
  _slider_row.tsx                 NEW — labeled slider row helper for multi-control vintage panels
  types.ts                        MODIFY — add vinyl303/vinyl404/cassette slot unions
  registry.ts                     MODIFY — register the three new definitions
  vinyl303/{definition.ts,panel.tsx} NEW
  vinyl404/{definition.ts,panel.tsx} NEW
  cassette/{definition.ts,panel.tsx} NEW

src/audio/worklets/
  vintage-core.ts                 NEW — deterministic PRNG, one-pole filters, envelope, fractional delay, soft clip
  vinyl303.worklet.ts             NEW
  vinyl404.worklet.ts             NEW
  cassette.worklet.ts             NEW
  processor-shim.ts               EXISTING — reused by the new worklets' unit tests

src/audio/graph.ts                MODIFY — load the three new worklet modules
src/screens/EffectsRack.tsx       MODIFY — add header value labels for the three new slot kinds

tests/unit/
  add-effect-menu.test.tsx        MODIFY — menu count + new labels
  chain-store.test.ts             MODIFY — addSlot defaults for a vintage effect
  persist.test.ts                 MODIFY — persisted chain can hold a vintage effect
  effects/registry.test.ts        MODIFY — registry includes the new kinds
  effects/vinyl303.test.ts        NEW
  effects/vinyl404.test.ts        NEW
  effects/cassette.test.ts        NEW

tests/integration/
  vinyl303.spec.ts                NEW
  vinyl404.spec.ts                NEW
  cassette.spec.ts                NEW

tests/e2e/
  pedalboard.spec.ts              MODIFY — +Add menu and control-panel coverage
  restore-from-export.spec.ts     MODIFY — export/restore round-trip with Cassette Sim params
```

---

## Task 1: Implement 303 VinylSim and shared vintage primitives

**Files:**
- Create: `src/audio/effects/_slider_row.tsx`
- Create: `src/audio/effects/vinyl303/definition.ts`
- Create: `src/audio/effects/vinyl303/panel.tsx`
- Create: `src/audio/worklets/vintage-core.ts`
- Create: `src/audio/worklets/vinyl303.worklet.ts`
- Modify: `src/audio/effects/types.ts`
- Modify: `src/audio/effects/registry.ts`
- Modify: `src/audio/graph.ts`
- Modify: `src/screens/EffectsRack.tsx`
- Modify: `tests/unit/effects/registry.test.ts`
- Modify: `tests/unit/add-effect-menu.test.tsx`
- Modify: `tests/unit/chain-store.test.ts`
- Modify: `tests/unit/persist.test.ts`
- Create: `tests/unit/effects/vinyl303.test.ts`
- Create: `tests/integration/vinyl303.spec.ts`
- Modify: `tests/e2e/pedalboard.spec.ts`

- [ ] **Step 1: Smoke-test the current baseline**

```bash
cd /Users/dewoller/code/personal/imakeheat-web
npm run typecheck
npm test
```

Expected: both commands pass. That gives a clean pre-change checkpoint.

- [ ] **Step 2: Write the failing tests first**

Update `tests/unit/effects/registry.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { registry } from '../../../src/audio/effects/registry'

describe('effect registry', () => {
  it('exposes all seven effect kinds after 303 VinylSim lands', () => {
    const kinds = Array.from(registry.keys()).sort()
    expect(kinds).toEqual([
      'crusher',
      'echo',
      'filter',
      'pitch',
      'reverb',
      'srhold',
      'vinyl303',
    ])
  })

  it('every definition has the required shape', () => {
    for (const def of registry.values()) {
      expect(typeof def.kind).toBe('string')
      expect(typeof def.displayName).toBe('string')
      expect(typeof def.isNeutral).toBe('function')
      expect(typeof def.build).toBe('function')
      expect(def.defaultParams).toBeDefined()
    }
  })
})
```

Update `tests/unit/add-effect-menu.test.tsx`:

```ts
it('opens the menu and lists every registered effect', () => {
  const { getByRole, getAllByRole } = render(<AddEffectMenu onAdd={() => {}} />)
  fireEvent.click(getByRole('button', { name: '+ Add effect' }))
  expect(getByRole('menu')).toBeTruthy()
  const items = getAllByRole('menuitem')
  expect(items.length).toBe(registry.size)
  const names = items.map((el) => el.textContent)
  expect(names).toContain('303 VinylSim')
  expect(items.length).toBe(7)
})
```

Update `tests/unit/chain-store.test.ts`:

```ts
it('addSlot appends 303 VinylSim with neutral defaults and a fresh id', () => {
  const before = useSessionStore.getState().chain.length
  useSessionStore.getState().addSlot('vinyl303')
  const c = useSessionStore.getState().chain
  expect(c.length).toBe(before + 1)
  expect(c[c.length - 1]).toMatchObject({
    kind: 'vinyl303',
    enabled: true,
    params: { comp: 0, noise: 0, wowFlutter: 0, level: 100 },
  })
  expect(c[c.length - 1].id).toMatch(/^[0-9a-f-]{36}$/)
})
```

Update `tests/unit/persist.test.ts`:

```ts
it('persisted chain round-trips a 303 VinylSim slot', () => {
  useSessionStore.getState().addSlot('vinyl303')
  const chain = useSessionStore.getState().chain
  const persisted = JSON.parse(localStorage.getItem('imakeheat-chain') ?? '{}')
  expect(persisted.state.chain).toEqual(chain)
  expect(persisted.state.chain.at(-1).kind).toBe('vinyl303')
})
```

Create `tests/unit/effects/vinyl303.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import '../../../src/audio/worklets/processor-shim'
import { Vinyl303Processor } from '../../../src/audio/worklets/vinyl303.worklet'
import { runProcessor, postToProcessor } from '../../helpers/worklet'

const SR = 48000

function sine(freq: number, amp: number, durSec: number): Float32Array {
  const n = Math.round(durSec * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR)
  return out
}

function rms(buf: Float32Array): number {
  let s = 0
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]
  return Math.sqrt(s / buf.length)
}

function crest(buf: Float32Array): number {
  let peak = 0
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]))
  return peak / Math.max(1e-9, rms(buf))
}

describe('Vinyl303Processor', () => {
  it('neutral params are transparent within 1e-4 rms error', () => {
    const proc = new Vinyl303Processor(SR)
    postToProcessor(proc, { comp: 0, noise: 0, wowFlutter: 0, level: 100 })
    const input = sine(440, 0.5, 0.25)
    const out = runProcessor(proc, [input])[0]
    let err = 0
    for (let i = 0; i < input.length; i++) err += (out[i] - input[i]) ** 2
    expect(Math.sqrt(err / input.length)).toBeLessThan(1e-4)
  })

  it('noise=100 raises silence rms', () => {
    const proc = new Vinyl303Processor(SR)
    postToProcessor(proc, { comp: 0, noise: 100, wowFlutter: 0, level: 100 })
    const out = runProcessor(proc, [new Float32Array(4096)])[0]
    expect(rms(out)).toBeGreaterThan(0.003)
  })

  it('level=0 silences the output', () => {
    const proc = new Vinyl303Processor(SR)
    postToProcessor(proc, { comp: 0, noise: 0, wowFlutter: 0, level: 0 })
    const out = runProcessor(proc, [sine(440, 0.5, 0.1)])[0]
    expect(rms(out)).toBeLessThan(1e-6)
  })

  it('comp=100 lowers crest factor on a pulsed tone', () => {
    const dry = new Vinyl303Processor(SR)
    const wet = new Vinyl303Processor(SR)
    const input = sine(220, 0.9, 0.4)
    for (let i = 0; i < input.length; i += 300) input[i] = 1
    postToProcessor(dry, { comp: 0, noise: 0, wowFlutter: 0, level: 100 })
    postToProcessor(wet, { comp: 100, noise: 0, wowFlutter: 0, level: 100 })
    expect(crest(runProcessor(wet, [input])[0])).toBeLessThan(crest(runProcessor(dry, [input])[0]))
  })

  it('wowFlutter=100 moves the output away from the dry waveform', () => {
    const proc = new Vinyl303Processor(SR)
    postToProcessor(proc, { comp: 0, noise: 0, wowFlutter: 100, level: 100 })
    const input = sine(440, 0.5, 0.3)
    const out = runProcessor(proc, [input])[0]
    let diff = 0
    for (let i = 0; i < input.length; i++) diff += Math.abs(out[i] - input[i])
    expect(diff / input.length).toBeGreaterThan(1e-3)
  })

  it('stereo-identical input stays stereo-identical output', () => {
    const proc = new Vinyl303Processor(SR)
    postToProcessor(proc, { comp: 40, noise: 30, wowFlutter: 25, level: 100 })
    const sig = sine(440, 0.5, 0.25)
    const out = runProcessor(proc, [sig, sig.slice()])
    for (let i = 0; i < out[0].length; i++) expect(out[0][i]).toBeCloseTo(out[1][i], 6)
  })
})
```

Create `tests/integration/vinyl303.spec.ts`:

```ts
import { test, expect } from '@playwright/test'
import type { Chain } from '../../src/audio/effects/types'

function chain303(params: { comp: number; noise: number; wowFlutter: number; level: number }): Chain {
  return [{ id: 'v', kind: 'vinyl303', enabled: true, params }]
}

function rms(xs: number[]): number {
  let s = 0
  for (const x of xs) s += x * x
  return Math.sqrt(s / xs.length)
}

test('neutral 303 VinylSim leaves a tone essentially unchanged', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const result = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.25
    const n = Math.round(sr * dur)
    const ch = new Float32Array(n)
    for (let i = 0; i < n; i++) ch[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / sr)
    return window.__run({
      kind: 'render',
      sourcePcm: [Array.from(ch)],
      sampleRate: sr,
      chain,
      trim: { startSec: 0, endSec: dur },
    })
  }, { chain: chain303({ comp: 0, noise: 0, wowFlutter: 0, level: 100 }) })

  const inputRms = 0.5 / Math.sqrt(2)
  expect(Math.abs(rms(result.pcm[0]) - inputRms)).toBeLessThan(0.01)
})

test('303 VinylSim noise raises the silence floor', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const result = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.4
    const n = Math.round(sr * dur)
    return window.__run({
      kind: 'render',
      sourcePcm: [Array.from(new Float32Array(n))],
      sampleRate: sr,
      chain,
      trim: { startSec: 0, endSec: dur },
    })
  }, { chain: chain303({ comp: 0, noise: 100, wowFlutter: 0, level: 100 }) })

  expect(rms(result.pcm[0])).toBeGreaterThan(0.003)
})

test('303 VinylSim preserves stereo symmetry for identical stereo input', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const result = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.3
    const n = Math.round(sr * dur)
    const ch = new Float32Array(n)
    for (let i = 0; i < n; i++) ch[i] = 0.4 * Math.sin((2 * Math.PI * 330 * i) / sr)
    return window.__run({
      kind: 'render',
      sourcePcm: [Array.from(ch), Array.from(ch)],
      sampleRate: sr,
      chain,
      trim: { startSec: 0, endSec: dur },
    })
  }, { chain: chain303({ comp: 45, noise: 25, wowFlutter: 30, level: 100 }) })

  for (let i = 0; i < result.pcm[0].length; i++) {
    expect(result.pcm[0][i]).toBe(result.pcm[1][i])
  }
})
```

Update `tests/e2e/pedalboard.spec.ts` with a new test:

```ts
test('+Add 303 VinylSim shows its labeled controls', async ({ page }) => {
  await gotoEffects(page)
  await page.getByRole('button', { name: '+ Add effect' }).click()
  await page.getByRole('menuitem', { name: '303 VinylSim' }).click()

  const group = page.getByRole('group', { name: /303 VinylSim, position 5 of 5/ })
  await expect(group).toBeVisible()
  const toggle = group.getByRole('button', { name: /Expand 303 VinylSim|Collapse 303 VinylSim/ })
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()

  await expect(group.getByText('Comp')).toBeVisible()
  await expect(group.getByText('Noise')).toBeVisible()
  await expect(group.getByText('Wow/flutter')).toBeVisible()
  await expect(group.getByText('Level')).toBeVisible()
})
```

- [ ] **Step 3: Run the new tests to confirm they fail**

```bash
npx vitest run tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/chain-store.test.ts tests/unit/persist.test.ts tests/unit/effects/vinyl303.test.ts
npx playwright test tests/integration/vinyl303.spec.ts tests/e2e/pedalboard.spec.ts --grep "303 VinylSim"
```

Expected: FAIL with unknown `vinyl303` type/module errors.

- [ ] **Step 4: Add the shared slider-row and vintage-core helpers**

Create `src/audio/effects/_slider_row.tsx`:

```tsx
// ABOUTME: Slider row helper for multi-control effect panels.
// ABOUTME: Renders a control label, current value, slider rail, and semantic endpoints.

import { Slider } from '../../components/Slider'
import { Range } from '../../components/Range'

interface Props {
  label: string
  valueText: string
  value: number
  min: number
  max: number
  step: number
  left: string
  right: string
  onChange(next: number): void
  neutralCenter?: boolean
}

export function SliderRow({
  label,
  valueText,
  value,
  min,
  max,
  step,
  left,
  right,
  onChange,
  neutralCenter = false,
}: Props) {
  const norm = (value - min) / (max - min)
  return (
    <div className="mt-2">
      <div className="mb-1 flex items-center justify-between font-mono text-[11px] text-rmai-mut">
        <span>{label}</span>
        <span>{valueText}</span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 z-10 h-[22px] cursor-pointer opacity-0"
        />
        <Slider value={norm} neutralCenter={neutralCenter} />
        <Range left={left} right={right} />
      </div>
    </div>
  )
}
```

Create `src/audio/worklets/vintage-core.ts`:

```ts
// ABOUTME: Shared vintage-DSP primitives for vinyl and cassette worklets.
// ABOUTME: Deterministic helpers only — no global mutable state outside a processor instance.

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

export function clampInt(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)))
}

export class Lcg {
  private state: number
  constructor(seed = 0xdecafbad) {
    this.state = seed >>> 0
  }
  next(): number {
    this.state = (1664525 * this.state + 1013904223) >>> 0
    return this.state / 0x100000000
  }
  bipolar(): number {
    return this.next() * 2 - 1
  }
}

export class OnePoleLowpass {
  private a = 0
  private z = 0
  setCutoff(hz: number, sr: number): void {
    const c = Math.max(10, Math.min(sr * 0.45, hz))
    this.a = Math.exp((-2 * Math.PI * c) / sr)
  }
  process(x: number): number {
    this.z = x * (1 - this.a) + this.z * this.a
    return this.z
  }
}

export class EnvelopeFollower {
  private env = 0
  private attack = 0
  private release = 0
  constructor(sr: number, attackMs: number, releaseMs: number) {
    this.attack = Math.exp(-1 / Math.max(1, sr * attackMs * 0.001))
    this.release = Math.exp(-1 / Math.max(1, sr * releaseMs * 0.001))
  }
  process(x: number): number {
    const v = Math.abs(x)
    const c = v > this.env ? this.attack : this.release
    this.env = v + c * (this.env - v)
    return this.env
  }
}

export class FractionalDelay {
  private readonly buf: Float32Array
  private write = 0
  constructor(size: number) {
    this.buf = new Float32Array(size)
  }
  process(x: number, delaySamples: number): number {
    this.buf[this.write] = x
    const len = this.buf.length
    const read = (this.write - delaySamples + len * 8) % len
    const i0 = Math.floor(read) % len
    const frac = read - Math.floor(read)
    const i1 = (i0 + 1) % len
    const y = this.buf[i0] * (1 - frac) + this.buf[i1] * frac
    this.write = (this.write + 1) % len
    return y
  }
}

export function softClip(x: number, drive01: number): number {
  const g = 1 + clamp01(drive01) * 12
  return Math.tanh(x * g) / Math.tanh(g)
}

export function wowFlutterOffset(amount01: number, frame: number, sr: number, wowDepth = 6, flutterDepth = 1.5): number {
  const a = clamp01(amount01)
  const t = frame / sr
  const wow = Math.sin(2 * Math.PI * (0.25 + 0.75 * a) * t) * (wowDepth * a)
  const flutter = Math.sin(2 * Math.PI * (4 + 6 * a) * t) * (flutterDepth * a)
  return Math.max(1, 1 + wow + flutter)
}
```

- [ ] **Step 5: Implement 303 VinylSim end-to-end**

Update `src/audio/effects/types.ts`:

```ts
export type EffectKind =
  | 'crusher' | 'srhold' | 'pitch' | 'filter'
  | 'echo' | 'reverb'
  | 'vinyl303'

export type Slot =
  | (SlotBase & { kind: 'crusher'; params: { bitDepth: 2 | 4 | 8 | 12 | 16 } })
  | (SlotBase & { kind: 'srhold';  params: { sampleRateHz: number } })
  | (SlotBase & { kind: 'pitch';   params: { semitones: number; speed: number } })
  | (SlotBase & { kind: 'filter';  params: { value: number } })
  | (SlotBase & { kind: 'echo';    params: { timeMs: number; feedback: number; mix: number } })
  | (SlotBase & { kind: 'reverb';  params: { size: number; decay: number; mix: number } })
  | (SlotBase & { kind: 'vinyl303'; params: { comp: number; noise: number; wowFlutter: number; level: number } })
```

Update `src/audio/effects/registry.ts`:

```ts
import './crusher/definition'
import './srhold/definition'
import './pitch/definition'
import './filter/definition'
import './echo/definition'
import './reverb/definition'
import './vinyl303/definition'
```

Create `src/audio/effects/vinyl303/definition.ts`:

```ts
// ABOUTME: 303 VinylSim EffectDefinition — compressor/noise/wow/level vintage record coloration.
// ABOUTME: Neutral defaults bypass the slot entirely until the user moves a control.

import { register } from '../_internal'
import type { EffectDefinition, EffectNode } from '../types'
import vinyl303Url from '../../worklets/vinyl303.worklet.ts?worker&url'
import { Vinyl303Panel } from './panel'

void vinyl303Url

type P = { comp: number; noise: number; wowFlutter: number; level: number }

const def: EffectDefinition<'vinyl303'> = {
  kind: 'vinyl303',
  displayName: '303 VinylSim',
  defaultParams: { comp: 0, noise: 0, wowFlutter: 0, level: 100 },
  isNeutral: (p) => p.comp === 0 && p.noise === 0 && p.wowFlutter === 0 && p.level === 100,
  build(ctx, params): EffectNode<P> {
    const node = new AudioWorkletNode(ctx, 'vinyl303')
    node.port.postMessage(params)
    return {
      input: node,
      output: node,
      apply(p) { node.port.postMessage(p) },
      dispose() { node.disconnect() },
    }
  },
  Panel: Vinyl303Panel,
}

register(def)
```

Create `src/audio/effects/vinyl303/panel.tsx`:

```tsx
// ABOUTME: 303 VinylSim panel — labeled controls for compression, record noise, wow/flutter, and output level.
// ABOUTME: Uses the shared SliderRow helper because the effect has four named controls.

import { SliderRow } from '../_slider_row'
import type { Slot } from '../types'

interface Props {
  slot: Extract<Slot, { kind: 'vinyl303' }>
  onChange(patch: Partial<{ comp: number; noise: number; wowFlutter: number; level: number }>): void
}

export function Vinyl303Panel({ slot, onChange }: Props) {
  return (
    <>
      <SliderRow label="Comp" valueText={`${slot.params.comp}`} value={slot.params.comp} min={0} max={100} step={1} left="open" right="squashed" onChange={(v) => onChange({ comp: v })} />
      <SliderRow label="Noise" valueText={`${slot.params.noise}`} value={slot.params.noise} min={0} max={100} step={1} left="clean" right="dirty" onChange={(v) => onChange({ noise: v })} />
      <SliderRow label="Wow/flutter" valueText={`${slot.params.wowFlutter}`} value={slot.params.wowFlutter} min={0} max={100} step={1} left="steady" right="warped" onChange={(v) => onChange({ wowFlutter: v })} />
      <SliderRow label="Level" valueText={`${slot.params.level}`} value={slot.params.level} min={0} max={100} step={1} left="mute" right="unity" onChange={(v) => onChange({ level: v })} />
    </>
  )
}
```

Create `src/audio/worklets/vinyl303.worklet.ts`:

```ts
// ABOUTME: 303 VinylSim worklet — one-knob compression, record-noise bed, wow/flutter, and output trim.
// ABOUTME: Uses deterministic shared noise and modulation so offline tests are repeatable and stereo stays symmetric.

import './processor-shim'
import { clampInt, EnvelopeFollower, FractionalDelay, Lcg, OnePoleLowpass, softClip, wowFlutterOffset } from './vintage-core'

declare const sampleRate: number

interface ChannelState {
  delay: FractionalDelay
  contour: OnePoleLowpass
  noiseLp: OnePoleLowpass
  rumbleLp: OnePoleLowpass
  env: EnvelopeFollower
}

export class Vinyl303Processor extends AudioWorkletProcessor {
  private sr: number
  private comp = 0
  private noise = 0
  private wowFlutter = 0
  private level = 100
  private frame = 0
  private rng = new Lcg(0x30330330)
  private channels = new Map<number, ChannelState>()

  constructor(_sr?: number) {
    super()
    this.sr = typeof _sr === 'number' ? _sr : sampleRate
    ;(this as { port: MessagePort }).port.onmessage = (ev: MessageEvent) => {
      const d = ev.data as Partial<{ comp: number; noise: number; wowFlutter: number; level: number }>
      if (typeof d.comp === 'number') this.comp = clampInt(d.comp, 0, 100)
      if (typeof d.noise === 'number') this.noise = clampInt(d.noise, 0, 100)
      if (typeof d.wowFlutter === 'number') this.wowFlutter = clampInt(d.wowFlutter, 0, 100)
      if (typeof d.level === 'number') this.level = clampInt(d.level, 0, 100)
    }
  }

  private stateFor(channel: number): ChannelState {
    let st = this.channels.get(channel)
    if (!st) {
      st = {
        delay: new FractionalDelay(256),
        contour: new OnePoleLowpass(),
        noiseLp: new OnePoleLowpass(),
        rumbleLp: new OnePoleLowpass(),
        env: new EnvelopeFollower(this.sr, 5, 80),
      }
      st.contour.setCutoff(7000, this.sr)
      st.noiseLp.setCutoff(6000, this.sr)
      st.rumbleLp.setCutoff(120, this.sr)
      this.channels.set(channel, st)
    }
    return st
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0]
    const output = outputs[0]
    if (!input || input.length === 0) return true

    const comp01 = this.comp / 100
    const noise01 = this.noise / 100
    const wow01 = this.wowFlutter / 100
    const level = this.level / 100

    for (let i = 0; i < input[0].length; i++) {
      const surface = noise01 * 0.012 * this.rng.bipolar()
      const crackle = this.rng.next() < noise01 * 0.0008 ? this.rng.bipolar() * 0.08 : 0
      const correlatedNoise = surface + crackle

      for (let c = 0; c < input.length; c++) {
        const st = this.stateFor(c)
        const x = input[c][i]
        const env = st.env.process(x)
        const threshold = 0.65 - comp01 * 0.45
        const ratio = 1 + comp01 * 7
        const over = Math.max(0, env - threshold)
        const gain = over > 0 ? 1 / (1 + over * ratio) : 1
        let y = x * gain * (1 + comp01 * 0.35)
        y = y * 0.8 + st.contour.process(y) * 0.2
        y = softClip(y, comp01 * 0.35)
        const wobble = wowFlutterOffset(wow01, this.frame + i, this.sr, 7, 1.8)
        y = st.delay.process(y, wobble)
        const hiss = st.noiseLp.process(correlatedNoise)
        const rumble = st.rumbleLp.process(correlatedNoise) * 0.35
        output[c][i] = (y + hiss + rumble) * level
      }
    }

    this.frame += input[0].length
    return true
  }
}

registerProcessor('vinyl303', Vinyl303Processor)
```

Update `src/audio/graph.ts`:

```ts
import vinyl303Url from './worklets/vinyl303.worklet.ts?worker&url'

export async function loadWorklets(ctx: BaseAudioContext): Promise<void> {
  await ctx.audioWorklet.addModule(bitcrusherUrl)
  await ctx.audioWorklet.addModule(srholdUrl)
  await ctx.audioWorklet.addModule(wsolaUrl)
  await ctx.audioWorklet.addModule(echoUrl)
  await ctx.audioWorklet.addModule(reverbUrl)
  await ctx.audioWorklet.addModule(vinyl303Url)
}
```

Update `src/screens/EffectsRack.tsx`:

```ts
    case 'vinyl303':
      return `comp ${slot.params.comp}`
```

- [ ] **Step 6: Run targeted tests and make them pass**

```bash
npx vitest run tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/chain-store.test.ts tests/unit/persist.test.ts tests/unit/effects/vinyl303.test.ts
npx playwright test tests/integration/vinyl303.spec.ts
npx playwright test tests/e2e/pedalboard.spec.ts --grep "303 VinylSim"
```

Expected: PASS.

- [ ] **Step 7: Commit Task 1**

```bash
git add src/audio/effects/_slider_row.tsx src/audio/effects/types.ts src/audio/effects/registry.ts src/audio/effects/vinyl303 src/audio/worklets/vintage-core.ts src/audio/worklets/vinyl303.worklet.ts src/audio/graph.ts src/screens/EffectsRack.tsx tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/chain-store.test.ts tests/unit/persist.test.ts tests/unit/effects/vinyl303.test.ts tests/integration/vinyl303.spec.ts tests/e2e/pedalboard.spec.ts
git commit -m "feat: add 303 vinyl effect"
```

---

## Task 2: Implement 404 VinylSim

**Files:**
- Create: `src/audio/effects/vinyl404/definition.ts`
- Create: `src/audio/effects/vinyl404/panel.tsx`
- Create: `src/audio/worklets/vinyl404.worklet.ts`
- Modify: `src/audio/effects/types.ts`
- Modify: `src/audio/effects/registry.ts`
- Modify: `src/audio/graph.ts`
- Modify: `src/screens/EffectsRack.tsx`
- Modify: `tests/unit/effects/registry.test.ts`
- Modify: `tests/unit/add-effect-menu.test.tsx`
- Create: `tests/unit/effects/vinyl404.test.ts`
- Create: `tests/integration/vinyl404.spec.ts`
- Modify: `tests/e2e/pedalboard.spec.ts`

- [ ] **Step 1: Add failing tests for 404 VinylSim**

Create `tests/unit/effects/vinyl404.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import '../../../src/audio/worklets/processor-shim'
import { Vinyl404Processor } from '../../../src/audio/worklets/vinyl404.worklet'
import { runProcessor, postToProcessor } from '../../helpers/worklet'

const SR = 48000

function sine(freq: number, amp: number, durSec: number): Float32Array {
  const n = Math.round(durSec * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR)
  return out
}

function rms(buf: Float32Array): number {
  let s = 0
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]
  return Math.sqrt(s / buf.length)
}

describe('Vinyl404Processor', () => {
  it('neutral params are transparent', () => {
    const proc = new Vinyl404Processor(SR)
    postToProcessor(proc, { frequency: 100, noise: 0, wowFlutter: 0 })
    const input = sine(440, 0.5, 0.2)
    const out = runProcessor(proc, [input])[0]
    let err = 0
    for (let i = 0; i < input.length; i++) err += (out[i] - input[i]) ** 2
    expect(Math.sqrt(err / input.length)).toBeLessThan(1e-4)
  })

  it('frequency=0 darkens an 8 kHz tone more than frequency=100', () => {
    const dark = new Vinyl404Processor(SR)
    const full = new Vinyl404Processor(SR)
    postToProcessor(dark, { frequency: 0, noise: 0, wowFlutter: 0 })
    postToProcessor(full, { frequency: 100, noise: 0, wowFlutter: 0 })
    expect(rms(runProcessor(dark, [sine(8000, 0.5, 0.2)])[0])).toBeLessThan(rms(runProcessor(full, [sine(8000, 0.5, 0.2)])[0]))
  })

  it('noise=100 raises silence rms', () => {
    const proc = new Vinyl404Processor(SR)
    postToProcessor(proc, { frequency: 100, noise: 100, wowFlutter: 0 })
    expect(rms(runProcessor(proc, [new Float32Array(4096)])[0])).toBeGreaterThan(0.002)
  })

  it('stereo-identical input stays stereo-identical output', () => {
    const proc = new Vinyl404Processor(SR)
    postToProcessor(proc, { frequency: 45, noise: 30, wowFlutter: 25 })
    const sig = sine(440, 0.5, 0.25)
    const out = runProcessor(proc, [sig, sig.slice()])
    for (let i = 0; i < out[0].length; i++) expect(out[0][i]).toBeCloseTo(out[1][i], 6)
  })
})
```

Create `tests/integration/vinyl404.spec.ts`:

```ts
import { test, expect } from '@playwright/test'
import type { Chain } from '../../src/audio/effects/types'

function chain404(params: { frequency: number; noise: number; wowFlutter: number }): Chain {
  return [{ id: 'v', kind: 'vinyl404', enabled: true, params }]
}

function rms(xs: number[]): number {
  let s = 0
  for (const x of xs) s += x * x
  return Math.sqrt(s / xs.length)
}

test('frequency=0 attenuates an 8 kHz tone', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const result = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.2
    const n = Math.round(sr * dur)
    const ch = new Float32Array(n)
    for (let i = 0; i < n; i++) ch[i] = 0.5 * Math.sin((2 * Math.PI * 8000 * i) / sr)
    return window.__run({
      kind: 'render',
      sourcePcm: [Array.from(ch)],
      sampleRate: sr,
      chain,
      trim: { startSec: 0, endSec: dur },
    })
  }, { chain: chain404({ frequency: 0, noise: 0, wowFlutter: 0 }) })

  expect(rms(result.pcm[0])).toBeLessThan(0.2)
})

test('404 VinylSim noise raises the silence floor', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const result = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.4
    const n = Math.round(sr * dur)
    return window.__run({
      kind: 'render',
      sourcePcm: [Array.from(new Float32Array(n))],
      sampleRate: sr,
      chain,
      trim: { startSec: 0, endSec: dur },
    })
  }, { chain: chain404({ frequency: 100, noise: 100, wowFlutter: 0 }) })

  expect(rms(result.pcm[0])).toBeGreaterThan(0.002)
})
```

Update `tests/unit/effects/registry.test.ts` expected kinds to include `'vinyl404'`.

Update `tests/unit/add-effect-menu.test.tsx`:

```ts
expect(names).toContain('404 VinylSim')
expect(items.length).toBe(8)
```

Update `tests/e2e/pedalboard.spec.ts` with:

```ts
test('+Add 404 VinylSim shows its labeled controls', async ({ page }) => {
  await gotoEffects(page)
  await page.getByRole('button', { name: '+ Add effect' }).click()
  await page.getByRole('menuitem', { name: '404 VinylSim' }).click()

  const group = page.getByRole('group', { name: /404 VinylSim, position 5 of 5/ })
  await expect(group).toBeVisible()
  const toggle = group.getByRole('button', { name: /Expand 404 VinylSim|Collapse 404 VinylSim/ })
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()

  await expect(group.getByText('Frequency')).toBeVisible()
  await expect(group.getByText('Noise')).toBeVisible()
  await expect(group.getByText('Wow/flutter')).toBeVisible()
})
```

- [ ] **Step 2: Run the new tests to confirm they fail**

```bash
npx vitest run tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/effects/vinyl404.test.ts
npx playwright test tests/integration/vinyl404.spec.ts tests/e2e/pedalboard.spec.ts --grep "404 VinylSim"
```

Expected: FAIL with unknown `vinyl404` type/module errors.

- [ ] **Step 3: Implement 404 VinylSim**

Update `src/audio/effects/types.ts`:

```ts
export type EffectKind =
  | 'crusher' | 'srhold' | 'pitch' | 'filter'
  | 'echo' | 'reverb'
  | 'vinyl303' | 'vinyl404'

export type Slot =
  | (SlotBase & { kind: 'crusher'; params: { bitDepth: 2 | 4 | 8 | 12 | 16 } })
  | (SlotBase & { kind: 'srhold';  params: { sampleRateHz: number } })
  | (SlotBase & { kind: 'pitch';   params: { semitones: number; speed: number } })
  | (SlotBase & { kind: 'filter';  params: { value: number } })
  | (SlotBase & { kind: 'echo';    params: { timeMs: number; feedback: number; mix: number } })
  | (SlotBase & { kind: 'reverb';  params: { size: number; decay: number; mix: number } })
  | (SlotBase & { kind: 'vinyl303'; params: { comp: number; noise: number; wowFlutter: number; level: number } })
  | (SlotBase & { kind: 'vinyl404'; params: { frequency: number; noise: number; wowFlutter: number } })
```

Create `src/audio/effects/vinyl404/definition.ts`:

```ts
// ABOUTME: 404 VinylSim EffectDefinition — playback-response darkening, cleaner record noise, subtle wow/flutter.
// ABOUTME: Neutral defaults bypass the slot entirely.

import { register } from '../_internal'
import type { EffectDefinition, EffectNode } from '../types'
import vinyl404Url from '../../worklets/vinyl404.worklet.ts?worker&url'
import { Vinyl404Panel } from './panel'

void vinyl404Url

type P = { frequency: number; noise: number; wowFlutter: number }

const def: EffectDefinition<'vinyl404'> = {
  kind: 'vinyl404',
  displayName: '404 VinylSim',
  defaultParams: { frequency: 100, noise: 0, wowFlutter: 0 },
  isNeutral: (p) => p.frequency === 100 && p.noise === 0 && p.wowFlutter === 0,
  build(ctx, params): EffectNode<P> {
    const node = new AudioWorkletNode(ctx, 'vinyl404')
    node.port.postMessage(params)
    return {
      input: node,
      output: node,
      apply(p) { node.port.postMessage(p) },
      dispose() { node.disconnect() },
    }
  },
  Panel: Vinyl404Panel,
}

register(def)
```

Create `src/audio/effects/vinyl404/panel.tsx`:

```tsx
// ABOUTME: 404 VinylSim panel — labeled controls for playback response, surface noise, and wow/flutter.
// ABOUTME: Mirrors the existing slot-card layout without introducing a second UI system.

import { SliderRow } from '../_slider_row'
import type { Slot } from '../types'

interface Props {
  slot: Extract<Slot, { kind: 'vinyl404' }>
  onChange(patch: Partial<{ frequency: number; noise: number; wowFlutter: number }>): void
}

export function Vinyl404Panel({ slot, onChange }: Props) {
  return (
    <>
      <SliderRow label="Frequency" valueText={`${slot.params.frequency}`} value={slot.params.frequency} min={0} max={100} step={1} left="muffled" right="full" onChange={(v) => onChange({ frequency: v })} />
      <SliderRow label="Noise" valueText={`${slot.params.noise}`} value={slot.params.noise} min={0} max={100} step={1} left="clean" right="dirty" onChange={(v) => onChange({ noise: v })} />
      <SliderRow label="Wow/flutter" valueText={`${slot.params.wowFlutter}`} value={slot.params.wowFlutter} min={0} max={100} step={1} left="steady" right="warped" onChange={(v) => onChange({ wowFlutter: v })} />
    </>
  )
}
```

Create `src/audio/worklets/vinyl404.worklet.ts`:

```ts
// ABOUTME: 404 VinylSim worklet — playback-response darkening, cleaner surface noise, subtler wow/flutter.
// ABOUTME: Shares deterministic primitives with the other vintage worklets.

import './processor-shim'
import { clampInt, FractionalDelay, Lcg, OnePoleLowpass, wowFlutterOffset } from './vintage-core'

declare const sampleRate: number

interface ChannelState {
  delay: FractionalDelay
  body: OnePoleLowpass
  dark: OnePoleLowpass
  noiseLp: OnePoleLowpass
}

export class Vinyl404Processor extends AudioWorkletProcessor {
  private sr: number
  private frequency = 100
  private noise = 0
  private wowFlutter = 0
  private frame = 0
  private rng = new Lcg(0x40440440)
  private channels = new Map<number, ChannelState>()

  constructor(_sr?: number) {
    super()
    this.sr = typeof _sr === 'number' ? _sr : sampleRate
    ;(this as { port: MessagePort }).port.onmessage = (ev: MessageEvent) => {
      const d = ev.data as Partial<{ frequency: number; noise: number; wowFlutter: number }>
      if (typeof d.frequency === 'number') this.frequency = clampInt(d.frequency, 0, 100)
      if (typeof d.noise === 'number') this.noise = clampInt(d.noise, 0, 100)
      if (typeof d.wowFlutter === 'number') this.wowFlutter = clampInt(d.wowFlutter, 0, 100)
    }
  }

  private stateFor(channel: number): ChannelState {
    let st = this.channels.get(channel)
    if (!st) {
      st = {
        delay: new FractionalDelay(256),
        body: new OnePoleLowpass(),
        dark: new OnePoleLowpass(),
        noiseLp: new OnePoleLowpass(),
      }
      st.body.setCutoff(500, this.sr)
      st.dark.setCutoff(14000, this.sr)
      st.noiseLp.setCutoff(8000, this.sr)
      this.channels.set(channel, st)
    }
    return st
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0]
    const output = outputs[0]
    if (!input || input.length === 0) return true

    const freq01 = this.frequency / 100
    const noise01 = this.noise / 100
    const wow01 = this.wowFlutter / 100

    for (let i = 0; i < input[0].length; i++) {
      const sharedNoise = noise01 * 0.008 * this.rng.bipolar()
      for (let c = 0; c < input.length; c++) {
        const st = this.stateFor(c)
        st.dark.setCutoff(1200 + freq01 * 16000, this.sr)
        const x = input[c][i]
        const body = st.body.process(x) * (1 - freq01) * 0.18
        let y = st.dark.process(x) + body
        y = st.delay.process(y, wowFlutterOffset(wow01 * 0.6, this.frame + i, this.sr, 4, 1))
        y += st.noiseLp.process(sharedNoise)
        output[c][i] = y
      }
    }

    this.frame += input[0].length
    return true
  }
}

registerProcessor('vinyl404', Vinyl404Processor)
```

Update `src/audio/effects/registry.ts`:

```ts
import './vinyl303/definition'
import './vinyl404/definition'
```

Update `src/audio/graph.ts`:

```ts
import vinyl404Url from './worklets/vinyl404.worklet.ts?worker&url'

await ctx.audioWorklet.addModule(vinyl404Url)
```

Update `src/screens/EffectsRack.tsx`:

```ts
    case 'vinyl404':
      return `freq ${slot.params.frequency}`
```

- [ ] **Step 4: Run targeted tests and make them pass**

```bash
npx vitest run tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/effects/vinyl404.test.ts
npx playwright test tests/integration/vinyl404.spec.ts
npx playwright test tests/e2e/pedalboard.spec.ts --grep "404 VinylSim"
```

Expected: PASS.

- [ ] **Step 5: Commit Task 2**

```bash
git add src/audio/effects/types.ts src/audio/effects/registry.ts src/audio/effects/vinyl404 src/audio/worklets/vinyl404.worklet.ts src/audio/graph.ts src/screens/EffectsRack.tsx tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/effects/vinyl404.test.ts tests/integration/vinyl404.spec.ts tests/e2e/pedalboard.spec.ts
git commit -m "feat: add 404 vinyl effect"
```

---

## Task 3: Implement Cassette Sim

**Files:**
- Create: `src/audio/effects/cassette/definition.ts`
- Create: `src/audio/effects/cassette/panel.tsx`
- Create: `src/audio/worklets/cassette.worklet.ts`
- Modify: `src/audio/effects/types.ts`
- Modify: `src/audio/effects/registry.ts`
- Modify: `src/audio/graph.ts`
- Modify: `src/screens/EffectsRack.tsx`
- Modify: `tests/unit/effects/registry.test.ts`
- Modify: `tests/unit/add-effect-menu.test.tsx`
- Modify: `tests/unit/chain-store.test.ts`
- Modify: `tests/unit/persist.test.ts`
- Create: `tests/unit/effects/cassette.test.ts`
- Create: `tests/integration/cassette.spec.ts`
- Modify: `tests/e2e/pedalboard.spec.ts`
- Modify: `tests/e2e/restore-from-export.spec.ts`

- [ ] **Step 1: Add failing tests for Cassette Sim**

Create `tests/unit/effects/cassette.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import '../../../src/audio/worklets/processor-shim'
import { CassetteProcessor } from '../../../src/audio/worklets/cassette.worklet'
import { runProcessor, postToProcessor } from '../../helpers/worklet'

const SR = 48000

function sine(freq: number, amp: number, durSec: number): Float32Array {
  const n = Math.round(durSec * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR)
  return out
}

function rms(buf: Float32Array): number {
  let s = 0
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]
  return Math.sqrt(s / buf.length)
}

function crest(buf: Float32Array): number {
  let peak = 0
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]))
  return peak / Math.max(1e-9, rms(buf))
}

describe('CassetteProcessor', () => {
  it('neutral params are transparent', () => {
    const proc = new CassetteProcessor(SR)
    postToProcessor(proc, { tone: 50, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 })
    const input = sine(440, 0.5, 0.25)
    const out = runProcessor(proc, [input])[0]
    let err = 0
    for (let i = 0; i < input.length; i++) err += (out[i] - input[i]) ** 2
    expect(Math.sqrt(err / input.length)).toBeLessThan(1e-4)
  })

  it('hiss=100 raises silence rms', () => {
    const proc = new CassetteProcessor(SR)
    postToProcessor(proc, { tone: 50, hiss: 100, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 })
    expect(rms(runProcessor(proc, [new Float32Array(4096)])[0])).toBeGreaterThan(0.003)
  })

  it('drive=100 lowers crest factor on a pulsed tone', () => {
    const dry = new CassetteProcessor(SR)
    const wet = new CassetteProcessor(SR)
    const input = sine(220, 0.8, 0.4)
    for (let i = 0; i < input.length; i += 240) input[i] = 1
    postToProcessor(dry, { tone: 50, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 })
    postToProcessor(wet, { tone: 50, hiss: 0, ageYears: 0, drive: 100, wowFlutter: 0, catch: 0 })
    expect(crest(runProcessor(wet, [input])[0])).toBeLessThan(crest(runProcessor(dry, [input])[0]))
  })

  it('ageYears=60 darkens an 8 kHz tone more than ageYears=0', () => {
    const fresh = new CassetteProcessor(SR)
    const old = new CassetteProcessor(SR)
    postToProcessor(fresh, { tone: 50, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 })
    postToProcessor(old, { tone: 50, hiss: 0, ageYears: 60, drive: 0, wowFlutter: 0, catch: 0 })
    expect(rms(runProcessor(old, [sine(8000, 0.5, 0.2)])[0])).toBeLessThan(rms(runProcessor(fresh, [sine(8000, 0.5, 0.2)])[0]))
  })

  it('catch=100 introduces local dips over a held tone', () => {
    const proc = new CassetteProcessor(SR)
    postToProcessor(proc, { tone: 50, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 100 })
    const out = runProcessor(proc, [sine(440, 0.5, 1.5)])[0]
    let dips = 0
    for (let i = 64; i < out.length; i++) {
      if (Math.abs(out[i]) < Math.abs(out[i - 1]) * 0.35) dips++
    }
    expect(dips).toBeGreaterThan(10)
  })
})
```

Create `tests/integration/cassette.spec.ts`:

```ts
import { test, expect } from '@playwright/test'
import type { Chain } from '../../src/audio/effects/types'

function chainCassette(params: {
  tone: number
  hiss: number
  ageYears: number
  drive: number
  wowFlutter: number
  catch: number
}): Chain {
  return [{ id: 'c', kind: 'cassette', enabled: true, params }]
}

function rms(xs: number[]): number {
  let s = 0
  for (const x of xs) s += x * x
  return Math.sqrt(s / xs.length)
}

test('tone=0 attenuates an 8 kHz tone more than tone=100', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const dark = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.2
    const n = Math.round(sr * dur)
    const ch = new Float32Array(n)
    for (let i = 0; i < n; i++) ch[i] = 0.5 * Math.sin((2 * Math.PI * 8000 * i) / sr)
    return window.__run({ kind: 'render', sourcePcm: [Array.from(ch)], sampleRate: sr, chain, trim: { startSec: 0, endSec: dur } })
  }, { chain: chainCassette({ tone: 0, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 }) })

  const bright = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.2
    const n = Math.round(sr * dur)
    const ch = new Float32Array(n)
    for (let i = 0; i < n; i++) ch[i] = 0.5 * Math.sin((2 * Math.PI * 8000 * i) / sr)
    return window.__run({ kind: 'render', sourcePcm: [Array.from(ch)], sampleRate: sr, chain, trim: { startSec: 0, endSec: dur } })
  }, { chain: chainCassette({ tone: 100, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 }) })

  expect(rms(dark.pcm[0])).toBeLessThan(rms(bright.pcm[0]))
})

test('hiss=100 raises the silence floor', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const result = await page.evaluate(async ({ chain }) => {
    const sr = 48000
    const dur = 0.4
    const n = Math.round(sr * dur)
    return window.__run({
      kind: 'render',
      sourcePcm: [Array.from(new Float32Array(n))],
      sampleRate: sr,
      chain,
      trim: { startSec: 0, endSec: dur },
    })
  }, { chain: chainCassette({ tone: 50, hiss: 100, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 }) })

  expect(rms(result.pcm[0])).toBeGreaterThan(0.003)
})
```

Update `tests/unit/effects/registry.test.ts` expected kinds to include `'cassette'`.

Update `tests/unit/add-effect-menu.test.tsx`:

```ts
expect(names).toContain('Cassette Sim')
expect(items.length).toBe(9)
```

Update `tests/unit/chain-store.test.ts` with:

```ts
it('addSlot appends Cassette Sim with neutral defaults', () => {
  useSessionStore.getState().addSlot('cassette')
  expect(useSessionStore.getState().chain.at(-1)).toMatchObject({
    kind: 'cassette',
    enabled: true,
    params: { tone: 50, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 },
  })
})
```

Update `tests/unit/persist.test.ts` with:

```ts
it('persisted chain round-trips a Cassette Sim slot', () => {
  useSessionStore.getState().addSlot('cassette')
  const persisted = JSON.parse(localStorage.getItem('imakeheat-chain') ?? '{}')
  expect(persisted.state.chain.at(-1)).toMatchObject({
    kind: 'cassette',
    params: { tone: 50, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 },
  })
})
```

Update `tests/e2e/pedalboard.spec.ts`:

```ts
test('+Add Cassette Sim shows its labeled controls', async ({ page }) => {
  await gotoEffects(page)
  await page.getByRole('button', { name: '+ Add effect' }).click()
  await page.getByRole('menuitem', { name: 'Cassette Sim' }).click()

  const group = page.getByRole('group', { name: /Cassette Sim, position 5 of 5/ })
  await expect(group).toBeVisible()
  const toggle = group.getByRole('button', { name: /Expand Cassette Sim|Collapse Cassette Sim/ })
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()

  await expect(group.getByText('Tone')).toBeVisible()
  await expect(group.getByText('Hiss')).toBeVisible()
  await expect(group.getByText('Age')).toBeVisible()
  await expect(group.getByText('Drive')).toBeVisible()
  await expect(group.getByText('Wow/flutter')).toBeVisible()
  await expect(group.getByText('Catch')).toBeVisible()
})
```

Update `tests/e2e/restore-from-export.spec.ts` to use Cassette Sim instead of crusher:

```ts
test('Restore loads an export chain containing Cassette Sim back into the live rack', async ({ page }) => {
  await page.goto('/')
  await page.setInputFiles('input[type="file"]', path.resolve(__dirname, '../fixtures/sine-440-1s.wav'))
  await expect(page.getByText('review the source')).toBeVisible()
  await page.getByText('to effects').click()
  await expect(page.getByText('effects rack')).toBeVisible()

  await page.getByRole('button', { name: '+ Add effect' }).click()
  await page.getByRole('menuitem', { name: 'Cassette Sim' }).click()

  const cassette = page.getByRole('group', { name: /Cassette Sim/ })
  const toggle = cassette.getByRole('button', { name: /Expand Cassette Sim|Collapse Cassette Sim/ })
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()

  for (const [index, value] of ['25', '60', '45', '70', '30', '80'].entries()) {
    await cassette.locator('input[type="range"]').nth(index).evaluate((el: HTMLInputElement, next) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, next)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
  }

  await page.getByText('render & export').click()
  await expect(page.getByRole('heading', { name: 'my exports' })).toBeVisible({ timeout: 10000 })

  await page.goto('/#/effects')
  await expect(page.getByText('effects rack')).toBeVisible()
  await page
    .locator('button.font-mono.text-xs.text-rmai-mut', { hasText: 'Reset' })
    .dispatchEvent('click')

  await page.goto('/#/exports')
  await page.getByRole('button', { name: 'Restore' }).first().click()

  const restored = page.getByRole('group', { name: /Cassette Sim/ })
  await expect(restored).toContainText('80')
})
```

- [ ] **Step 2: Run the new tests to confirm they fail**

```bash
npx vitest run tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/chain-store.test.ts tests/unit/persist.test.ts tests/unit/effects/cassette.test.ts
npx playwright test tests/integration/cassette.spec.ts tests/e2e/pedalboard.spec.ts tests/e2e/restore-from-export.spec.ts --grep "Cassette Sim|Restore loads an export chain containing Cassette Sim"
```

Expected: FAIL with unknown `cassette` type/module errors.

- [ ] **Step 3: Implement Cassette Sim**

Update `src/audio/effects/types.ts`:

```ts
export type EffectKind =
  | 'crusher' | 'srhold' | 'pitch' | 'filter'
  | 'echo' | 'reverb'
  | 'vinyl303' | 'vinyl404' | 'cassette'

export type Slot =
  | (SlotBase & { kind: 'crusher'; params: { bitDepth: 2 | 4 | 8 | 12 | 16 } })
  | (SlotBase & { kind: 'srhold';  params: { sampleRateHz: number } })
  | (SlotBase & { kind: 'pitch';   params: { semitones: number; speed: number } })
  | (SlotBase & { kind: 'filter';  params: { value: number } })
  | (SlotBase & { kind: 'echo';    params: { timeMs: number; feedback: number; mix: number } })
  | (SlotBase & { kind: 'reverb';  params: { size: number; decay: number; mix: number } })
  | (SlotBase & { kind: 'vinyl303'; params: { comp: number; noise: number; wowFlutter: number; level: number } })
  | (SlotBase & { kind: 'vinyl404'; params: { frequency: number; noise: number; wowFlutter: number } })
  | (SlotBase & { kind: 'cassette'; params: { tone: number; hiss: number; ageYears: number; drive: number; wowFlutter: number; catch: number } })
```

Create `src/audio/effects/cassette/definition.ts`:

```ts
// ABOUTME: Cassette Sim EffectDefinition — tone, hiss, age, drive, wow/flutter, and catch transport failures.
// ABOUTME: Neutral defaults bypass the slot entirely.

import { register } from '../_internal'
import type { EffectDefinition, EffectNode } from '../types'
import cassetteUrl from '../../worklets/cassette.worklet.ts?worker&url'
import { CassettePanel } from './panel'

void cassetteUrl

type P = { tone: number; hiss: number; ageYears: number; drive: number; wowFlutter: number; catch: number }

const def: EffectDefinition<'cassette'> = {
  kind: 'cassette',
  displayName: 'Cassette Sim',
  defaultParams: { tone: 50, hiss: 0, ageYears: 0, drive: 0, wowFlutter: 0, catch: 0 },
  isNeutral: (p) => p.tone === 50 && p.hiss === 0 && p.ageYears === 0 && p.drive === 0 && p.wowFlutter === 0 && p.catch === 0,
  build(ctx, params): EffectNode<P> {
    const node = new AudioWorkletNode(ctx, 'cassette')
    node.port.postMessage(params)
    return {
      input: node,
      output: node,
      apply(p) { node.port.postMessage(p) },
      dispose() { node.disconnect() },
    }
  },
  Panel: CassettePanel,
}

register(def)
```

Create `src/audio/effects/cassette/panel.tsx`:

```tsx
// ABOUTME: Cassette Sim panel — labeled controls for tilt tone, hiss, wear, drive, wow/flutter, and catch.
// ABOUTME: Uses the shared SliderRow helper to keep a six-control panel readable.

import { SliderRow } from '../_slider_row'
import type { Slot } from '../types'

interface Props {
  slot: Extract<Slot, { kind: 'cassette' }>
  onChange(patch: Partial<{ tone: number; hiss: number; ageYears: number; drive: number; wowFlutter: number; catch: number }>): void
}

export function CassettePanel({ slot, onChange }: Props) {
  return (
    <>
      <SliderRow label="Tone" valueText={`${slot.params.tone}`} value={slot.params.tone} min={0} max={100} step={1} left="dark" right="bright" onChange={(v) => onChange({ tone: v })} />
      <SliderRow label="Hiss" valueText={`${slot.params.hiss}`} value={slot.params.hiss} min={0} max={100} step={1} left="clean" right="dirty" onChange={(v) => onChange({ hiss: v })} />
      <SliderRow label="Age" valueText={`${slot.params.ageYears}y`} value={slot.params.ageYears} min={0} max={60} step={1} left="fresh" right="dead" onChange={(v) => onChange({ ageYears: v })} />
      <SliderRow label="Drive" valueText={`${slot.params.drive}`} value={slot.params.drive} min={0} max={100} step={1} left="clean" right="cooked" onChange={(v) => onChange({ drive: v })} />
      <SliderRow label="Wow/flutter" valueText={`${slot.params.wowFlutter}`} value={slot.params.wowFlutter} min={0} max={100} step={1} left="steady" right="warped" onChange={(v) => onChange({ wowFlutter: v })} />
      <SliderRow label="Catch" valueText={`${slot.params.catch}`} value={slot.params.catch} min={0} max={100} step={1} left="smooth" right="chewed" onChange={(v) => onChange({ catch: v })} />
    </>
  )
}
```

Create `src/audio/worklets/cassette.worklet.ts`:

```ts
// ABOUTME: Cassette worklet — tilt EQ, tape saturation, age darkening, wow/flutter, catch events, and hiss.
// ABOUTME: Uses shared deterministic primitives so offline renders stay stable and stereo remains correlated.

import './processor-shim'
import { clampInt, FractionalDelay, Lcg, OnePoleLowpass, softClip, wowFlutterOffset } from './vintage-core'

declare const sampleRate: number

interface ChannelState {
  delay: FractionalDelay
  toneLp: OnePoleLowpass
  ageLp: OnePoleLowpass
  hissLp: OnePoleLowpass
}

export class CassetteProcessor extends AudioWorkletProcessor {
  private sr: number
  private tone = 50
  private hiss = 0
  private ageYears = 0
  private drive = 0
  private wowFlutter = 0
  private catch = 0
  private frame = 0
  private rng = new Lcg(0xca55377e)
  private catchSamplesLeft = 0
  private channels = new Map<number, ChannelState>()

  constructor(_sr?: number) {
    super()
    this.sr = typeof _sr === 'number' ? _sr : sampleRate
    ;(this as { port: MessagePort }).port.onmessage = (ev: MessageEvent) => {
      const d = ev.data as Partial<{ tone: number; hiss: number; ageYears: number; drive: number; wowFlutter: number; catch: number }>
      if (typeof d.tone === 'number') this.tone = clampInt(d.tone, 0, 100)
      if (typeof d.hiss === 'number') this.hiss = clampInt(d.hiss, 0, 100)
      if (typeof d.ageYears === 'number') this.ageYears = clampInt(d.ageYears, 0, 60)
      if (typeof d.drive === 'number') this.drive = clampInt(d.drive, 0, 100)
      if (typeof d.wowFlutter === 'number') this.wowFlutter = clampInt(d.wowFlutter, 0, 100)
      if (typeof d.catch === 'number') this.catch = clampInt(d.catch, 0, 100)
    }
  }

  private stateFor(channel: number): ChannelState {
    let st = this.channels.get(channel)
    if (!st) {
      st = {
        delay: new FractionalDelay(512),
        toneLp: new OnePoleLowpass(),
        ageLp: new OnePoleLowpass(),
        hissLp: new OnePoleLowpass(),
      }
      st.toneLp.setCutoff(2500, this.sr)
      st.ageLp.setCutoff(12000, this.sr)
      st.hissLp.setCutoff(9000, this.sr)
      this.channels.set(channel, st)
    }
    return st
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0]
    const output = outputs[0]
    if (!input || input.length === 0) return true

    const tone01 = this.tone / 100
    const hiss01 = this.hiss / 100
    const age01 = this.ageYears / 60
    const drive01 = this.drive / 100
    const wow01 = this.wowFlutter / 100
    const catch01 = this.catch / 100

    for (let i = 0; i < input[0].length; i++) {
      if (this.catchSamplesLeft === 0 && this.rng.next() < catch01 * 0.0015) {
        this.catchSamplesLeft = Math.round(this.sr * (0.015 + catch01 * 0.05))
      }
      const catchGain = this.catchSamplesLeft > 0 ? 1 - catch01 * 0.55 : 1
      const hiss = hiss01 * 0.012 * this.rng.bipolar()

      for (let c = 0; c < input.length; c++) {
        const st = this.stateFor(c)
        const x = input[c][i]

        st.toneLp.setCutoff(900 + tone01 * 9000, this.sr)
        st.ageLp.setCutoff(2000 + (1 - age01) * 12000, this.sr)

        const lp = st.toneLp.process(x)
        const hp = x - lp
        let y = tone01 >= 0.5
          ? lp + hp * (1 + (tone01 - 0.5) * 1.4)
          : lp * (0.7 + (0.5 - tone01) * 1.3) + hp * 0.5

        y = softClip(y, drive01)
        y = st.ageLp.process(y) * (1 - age01 * 0.05)

        if (age01 > 0 && this.rng.next() < age01 * 0.0006) y *= 0.65

        const wobbleBase = wowFlutterOffset(wow01, this.frame + i, this.sr, 9, 2.2)
        const catchOffset = this.catchSamplesLeft > 0 ? catch01 * 20 : 0
        y = st.delay.process(y, wobbleBase + catchOffset)
        y *= catchGain
        y += st.hissLp.process(hiss)

        output[c][i] = y
      }

      if (this.catchSamplesLeft > 0) this.catchSamplesLeft--
    }

    this.frame += input[0].length
    return true
  }
}

registerProcessor('cassette', CassetteProcessor)
```

Update `src/audio/effects/registry.ts`:

```ts
import './vinyl303/definition'
import './vinyl404/definition'
import './cassette/definition'
```

Update `src/audio/graph.ts`:

```ts
import cassetteUrl from './worklets/cassette.worklet.ts?worker&url'

await ctx.audioWorklet.addModule(cassetteUrl)
```

Update `src/screens/EffectsRack.tsx`:

```ts
    case 'cassette':
      return `age ${slot.params.ageYears}y`
```

- [ ] **Step 4: Run targeted tests and make them pass**

```bash
npx vitest run tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/chain-store.test.ts tests/unit/persist.test.ts tests/unit/effects/cassette.test.ts
npx playwright test tests/integration/cassette.spec.ts
npx playwright test tests/e2e/pedalboard.spec.ts --grep "Cassette Sim"
npx playwright test tests/e2e/restore-from-export.spec.ts
```

Expected: PASS.

- [ ] **Step 5: Commit Task 3**

```bash
git add src/audio/effects/types.ts src/audio/effects/registry.ts src/audio/effects/cassette src/audio/worklets/cassette.worklet.ts src/audio/graph.ts src/screens/EffectsRack.tsx tests/unit/effects/registry.test.ts tests/unit/add-effect-menu.test.tsx tests/unit/chain-store.test.ts tests/unit/persist.test.ts tests/unit/effects/cassette.test.ts tests/integration/cassette.spec.ts tests/e2e/pedalboard.spec.ts tests/e2e/restore-from-export.spec.ts
git commit -m "feat: add cassette effect"
```

---

## Task 4: Run the full gate and clean up any regressions

**Files:**
- Modify: whatever failed during verification; keep fixes scoped to vintage effects and their tests

- [ ] **Step 1: Run the full required verification stack**

```bash
cd /Users/dewoller/code/personal/imakeheat-web
npm run typecheck
npm test
npm run build
npm run test:integration
npm run test:e2e
```

Expected: all five commands pass with no warnings, no noisy expected-error output, and no skipped test layers.

- [ ] **Step 2: If any gate fails, fix only the specific regression and re-run that gate**

Use the narrowest rerun first:

```bash
npx vitest run tests/unit/effects/vinyl303.test.ts tests/unit/effects/vinyl404.test.ts tests/unit/effects/cassette.test.ts
npx playwright test tests/integration/vinyl303.spec.ts tests/integration/vinyl404.spec.ts tests/integration/cassette.spec.ts
npx playwright test tests/e2e/pedalboard.spec.ts tests/e2e/restore-from-export.spec.ts
```

Expected: failures point to one vintage-effect change set, not to unrelated files.

- [ ] **Step 3: Commit the final verified state**

```bash
git add src/audio/effects/_slider_row.tsx src/audio/effects/types.ts src/audio/effects/registry.ts src/audio/effects/vinyl303 src/audio/effects/vinyl404 src/audio/effects/cassette src/audio/worklets/vintage-core.ts src/audio/worklets/vinyl303.worklet.ts src/audio/worklets/vinyl404.worklet.ts src/audio/worklets/cassette.worklet.ts src/audio/graph.ts src/screens/EffectsRack.tsx tests/unit/add-effect-menu.test.tsx tests/unit/chain-store.test.ts tests/unit/persist.test.ts tests/unit/effects/registry.test.ts tests/unit/effects/vinyl303.test.ts tests/unit/effects/vinyl404.test.ts tests/unit/effects/cassette.test.ts tests/integration/vinyl303.spec.ts tests/integration/vinyl404.spec.ts tests/integration/cassette.spec.ts tests/e2e/pedalboard.spec.ts tests/e2e/restore-from-export.spec.ts
git commit -m "feat: add vinyl and cassette pedalboard effects"
```

---

## Notes For The Implementer

- Keep the vintage noise and modulation **correlated across channels**. The repo already tests stereo symmetry aggressively; per-channel independent noise will make the tests scream for good reason.
- Keep every constructor guard that accepts `number | AudioWorkletNodeOptions` the same way `echo.worklet.ts` and `reverb.worklet.ts` do. The unit tests instantiate processors directly; the runtime does not.
- Do not add tail padding logic for these effects. They are immediate processors, not feedback tail generators.
- Do not smuggle wow/flutter through the pitch slot. That shortcut breaks chain order and makes the UI lie.
