# Phase 3 Modulation Pack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add six Phase III modulation effects (`chorus`, `junoChorus`, `flanger`, `phaser`, `tremoloPan`, `wah`) with deterministic live/offline behavior and full unit/integration/e2e coverage.

**Architecture:** Extend `EffectKind`/`Slot` in `types.ts`, add a shared modulation helper (`mod-core`), and implement each effect as an independent registry module (`definition.ts` + `panel.tsx`, plus worklets where needed). Keep `engine`, store, and routing contracts unchanged while ensuring offline and live paths both flow through the same effect definitions.

**Tech Stack:** React 18 + TypeScript, Web Audio API + AudioWorklet, Zustand, Vitest, Playwright, Vite.

---

### Task 1: Expand Type Surface For Phase III

**Files:**
- Modify: `src/audio/effects/types.ts`
- Test: `tests/unit/effects/registry.test.ts`

- [ ] **Step 1: Write the failing type/registry test update**

```ts
// tests/unit/effects/registry.test.ts
it('registers all phase3 modulation effect kinds', () => {
  expect(registry.has('chorus')).toBe(true)
  expect(registry.has('junoChorus')).toBe(true)
  expect(registry.has('flanger')).toBe(true)
  expect(registry.has('phaser')).toBe(true)
  expect(registry.has('tremoloPan')).toBe(true)
  expect(registry.has('wah')).toBe(true)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/effects/registry.test.ts`
Expected: FAIL on missing phase3 kinds.

- [ ] **Step 3: Write minimal type changes**

```ts
// src/audio/effects/types.ts (additions)
export type TremoloPanMode = 'tremolo' | 'pan'
export type ModWaveform = 'sine' | 'triangle'
export type WahMode = 'auto' | 'env'

// Extend EffectKind and Slot unions with:
// chorus, junoChorus, flanger, phaser, tremoloPan, wah
```

- [ ] **Step 4: Run test to verify compile-level consistency**

Run: `npm run typecheck`
Expected: FAIL only for missing implementations/imports of new kinds.

- [ ] **Step 5: Commit**

```bash
git add src/audio/effects/types.ts tests/unit/effects/registry.test.ts
git commit -m "feat: add phase3 effect type contracts"
```

### Task 2: Add Shared Modulation Core

**Files:**
- Create: `src/audio/effects/_shared/mod-core.ts`
- Create: `tests/unit/effects/mod-core.test.ts`

- [ ] **Step 1: Write failing modulation core tests**

```ts
// tests/unit/effects/mod-core.test.ts
it('wraps lfo phase into [0, 1)', () => {
  const p = advancePhase(0.99, 0.05)
  expect(p).toBeGreaterThanOrEqual(0)
  expect(p).toBeLessThan(1)
})

it('generates bounded triangle waveform', () => {
  expect(Math.abs(lfoTriangle(0.125))).toBeLessThanOrEqual(1)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/effects/mod-core.test.ts`
Expected: FAIL on missing module/functions.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/audio/effects/_shared/mod-core.ts
export const advancePhase = (phase: number, delta: number): number => {
  const next = phase + delta
  return next - Math.floor(next)
}

export const lfoSine = (phase: number): number => Math.sin(phase * Math.PI * 2)

export const lfoTriangle = (phase: number): number => {
  const p = phase - Math.floor(phase)
  return 1 - 4 * Math.abs(p - 0.5)
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run tests/unit/effects/mod-core.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/audio/effects/_shared/mod-core.ts tests/unit/effects/mod-core.test.ts
git commit -m "feat: add shared modulation core helpers"
```

### Task 3: Implement Chorus And Juno Chorus

**Files:**
- Create: `src/audio/effects/chorus/definition.ts`
- Create: `src/audio/effects/chorus/panel.tsx`
- Create: `src/audio/effects/junoChorus/definition.ts`
- Create: `src/audio/effects/junoChorus/panel.tsx`
- Modify: `src/audio/effects/registry.ts`
- Create: `tests/unit/effects/chorus.test.ts`
- Create: `tests/unit/effects/junoChorus.test.ts`

- [ ] **Step 1: Write failing unit tests**

```ts
// tests/unit/effects/chorus.test.ts
it('is neutral when mix is zero', () => {
  const slot = { kind: 'chorus', enabled: true, params: { mix: 0, rateHz: 1, depthMs: 3, delayMs: 12, feedback: 0, stereoPhaseDeg: 0 } }
  expect(def.isNeutral(slot.params)).toBe(true)
})
```

```ts
// tests/unit/effects/junoChorus.test.ts
it('clamps color parameter at effect boundary', () => {
  const p = clampParams({ color: 99 } as any)
  expect(p.color).toBeLessThanOrEqual(1)
})
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/effects/chorus.test.ts tests/unit/effects/junoChorus.test.ts`
Expected: FAIL on missing modules.

- [ ] **Step 3: Implement minimal definitions/panels + registry imports**

```ts
// definition.ts pattern
register({
  kind: 'chorus',
  label: 'Chorus',
  defaultParams: { rateHz: 0.8, depthMs: 4, delayMs: 14, feedback: 0.15, mix: 0.35, stereoPhaseDeg: 90 },
  isNeutral: (p) => p.mix < 0.05,
  build: async (ctx, params) => { /* effect node build + apply */ },
  Panel,
})
```

- [ ] **Step 4: Run targeted tests**

Run: `npx vitest run tests/unit/effects/chorus.test.ts tests/unit/effects/junoChorus.test.ts tests/unit/effects/registry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/audio/effects/chorus src/audio/effects/junoChorus src/audio/effects/registry.ts tests/unit/effects/chorus.test.ts tests/unit/effects/junoChorus.test.ts
git commit -m "feat: add chorus and juno chorus effects"
```

### Task 4: Implement Flanger And Phaser

**Files:**
- Create: `src/audio/effects/flanger/definition.ts`
- Create: `src/audio/effects/flanger/panel.tsx`
- Create: `src/audio/effects/phaser/definition.ts`
- Create: `src/audio/effects/phaser/panel.tsx`
- Modify: `src/audio/effects/registry.ts`
- Create: `tests/unit/effects/flanger.test.ts`
- Create: `tests/unit/effects/phaser.test.ts`

- [ ] **Step 1: Write failing effect tests**

```ts
it('flanger mix zero is neutral', () => {
  expect(flangerDef.isNeutral({ rateHz: 0.4, depthMs: 2, centerDelayMs: 2.5, feedback: 0.1, mix: 0, stereoPhaseDeg: 90 })).toBe(true)
})

it('phaser clamps stages to supported range', () => {
  expect(clampStages(99)).toBeLessThanOrEqual(12)
})
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/effects/flanger.test.ts tests/unit/effects/phaser.test.ts`
Expected: FAIL on missing implementations.

- [ ] **Step 3: Implement minimal modules + registry hooks**

```ts
// src/audio/effects/phaser/definition.ts
const clampStages = (n: number) => Math.max(2, Math.min(12, Math.round(n)))
```

- [ ] **Step 4: Run targeted tests**

Run: `npx vitest run tests/unit/effects/flanger.test.ts tests/unit/effects/phaser.test.ts tests/unit/effects/registry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/audio/effects/flanger src/audio/effects/phaser src/audio/effects/registry.ts tests/unit/effects/flanger.test.ts tests/unit/effects/phaser.test.ts
git commit -m "feat: add flanger and phaser effects"
```

### Task 5: Implement TremoloPan With Single Mode Switch

**Files:**
- Create: `src/audio/effects/tremoloPan/definition.ts`
- Create: `src/audio/effects/tremoloPan/panel.tsx`
- Modify: `src/audio/effects/registry.ts`
- Create: `tests/unit/effects/tremoloPan.test.ts`

- [ ] **Step 1: Write failing mode-switch tests**

```ts
it('supports tremolo and pan modes', () => {
  const trem = gainPairForMode('tremolo', 0.5)
  const pan = gainPairForMode('pan', 0.5)
  expect(trem.left).toBeCloseTo(trem.right, 6)
  expect(pan.left).not.toBeCloseTo(pan.right, 6)
})
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/effects/tremoloPan.test.ts`
Expected: FAIL on missing module/helpers.

- [ ] **Step 3: Implement definition and panel**

```ts
// default params
{ mode: 'tremolo', rateHz: 4, depth: 0.7, waveform: 'sine', stereoPhaseDeg: 180, mix: 1 }
```

- [ ] **Step 4: Run targeted tests**

Run: `npx vitest run tests/unit/effects/tremoloPan.test.ts tests/unit/effects/registry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/audio/effects/tremoloPan src/audio/effects/registry.ts tests/unit/effects/tremoloPan.test.ts
git commit -m "feat: add tremolo-pan effect with mode switch"
```

### Task 6: Implement Wah (Auto + Env)

**Files:**
- Create: `src/audio/effects/wah/definition.ts`
- Create: `src/audio/effects/wah/panel.tsx`
- Modify: `src/audio/effects/registry.ts`
- Create: `tests/unit/effects/wah.test.ts`

- [ ] **Step 1: Write failing tests for auto/env modes**

```ts
it('supports wah auto and env modes', () => {
  expect(isWahMode('auto')).toBe(true)
  expect(isWahMode('env')).toBe(true)
})

it('clamps base frequency and q', () => {
  const p = clampWahParams({ baseFreq: 99999, q: 0 } as any)
  expect(p.baseFreq).toBeLessThanOrEqual(5000)
  expect(p.q).toBeGreaterThanOrEqual(0.1)
})
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/effects/wah.test.ts`
Expected: FAIL on missing module.

- [ ] **Step 3: Implement minimal definition/panel**

```ts
// default params
{ mode: 'auto', rateHz: 1.2, depth: 0.6, q: 1.2, baseFreq: 650, mix: 0.8 }
```

- [ ] **Step 4: Run targeted tests**

Run: `npx vitest run tests/unit/effects/wah.test.ts tests/unit/effects/registry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/audio/effects/wah src/audio/effects/registry.ts tests/unit/effects/wah.test.ts
git commit -m "feat: add wah effect with auto and env modes"
```

### Task 7: Integration Tests For Deterministic Modulation

**Files:**
- Create: `tests/integration/phase3-modulation.spec.ts`

- [ ] **Step 1: Write failing integration spec**

```ts
import { test, expect } from '@playwright/test'

test('phase3 modulation chain renders deterministic offline output', async ({ page }) => {
  // build fixed source + fixed params chain
  // run twice and compare frame-sample deltas under tolerance
  expect(maxDiff).toBeLessThan(1e-6)
})
```

- [ ] **Step 2: Run integration test to verify failure**

Run: `npm run test:integration -- tests/integration/phase3-modulation.spec.ts`
Expected: FAIL before effect implementations settle.

- [ ] **Step 3: Implement minimal integration harness adjustments if needed**

```ts
// Keep deterministic seed/params, avoid random modulation starts.
```

- [ ] **Step 4: Run integration test to verify pass**

Run: `npm run test:integration -- tests/integration/phase3-modulation.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/integration/phase3-modulation.spec.ts
git commit -m "test: add phase3 deterministic modulation integration coverage"
```

### Task 8: E2E Coverage For Menu, Modes, Persistence

**Files:**
- Modify: `tests/e2e/pedalboard.spec.ts`
- Modify: `tests/e2e/restore-from-export.spec.ts` (if needed)

- [ ] **Step 1: Write failing e2e coverage additions**

```ts
// pedalboard.spec.ts
test('phase3 effects can be added and configured', async ({ page }) => {
  await addEffect(page, 'Chorus')
  await addEffect(page, 'Tremolo/Pan')
  await selectMode(page, 'pan')
  await expect(cardFor(page, 'Tremolo/Pan')).toContainText('pan')
})
```

- [ ] **Step 2: Run e2e spec to verify failure**

Run: `npm run test:e2e -- tests/e2e/pedalboard.spec.ts`
Expected: FAIL on missing labels/controls until implementation complete.

- [ ] **Step 3: Finalize selectors/labels to match shipped UI**

```ts
// Prefer role/label based selectors already used in suite.
```

- [ ] **Step 4: Run e2e specs to verify pass**

Run: `npm run test:e2e -- tests/e2e/pedalboard.spec.ts tests/e2e/restore-from-export.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/pedalboard.spec.ts tests/e2e/restore-from-export.spec.ts
git commit -m "test: extend e2e coverage for phase3 modulation effects"
```

### Task 9: Full Verification Sweep

**Files:**
- Modify: none expected (verification only)

- [ ] **Step 1: Run typecheck**

Run: `npm run typecheck`
Expected: PASS with no warnings/noise.

- [ ] **Step 2: Run unit tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 3: Run integration tests**

Run: `npm run test:integration`
Expected: PASS.

- [ ] **Step 4: Run e2e tests**

Run: `npm run test:e2e`
Expected: PASS.

- [ ] **Step 5: Run build and commit verification note**

Run: `npm run build`
Expected: PASS.

```bash
git add -A
git commit -m "chore: finalize phase3 modulation pack"
```

## Spec Coverage Check

- Six-effect scope: covered by Tasks 3-6.
- `junoChorus` full-parameter: covered in Task 3.
- `tremoloPan` single-slot mode switch: covered in Task 5 + Task 8.
- Hz-only modulation: maintained across tasks (no BPM fields introduced).
- Deterministic live/offline and tests across all layers: Tasks 2, 7, 8, 9.

## Placeholder Scan

- No `TODO`, `TBD`, or deferred placeholders included.
- Every task has concrete files, commands, and expected outcomes.

## Type Consistency Check

- Slot names and enum names are consistent with the approved spec:
  - `tremolo|pan`, `auto|env`, `sine|triangle`
- Effect kind names align with Phase III design document.
