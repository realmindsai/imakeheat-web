# Phase 2 Effects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement `tapeEcho`, `timeCtrlDly`, `overdrive`, `distortion`, and `wrmSaturator` with Phase 1-compatible registry/panel/test patterns and full unit/integration/e2e coverage.

**Architecture:** Add five independent effect kinds to the typed slot system and registry. Implement two delay effects with AudioWorklets and three saturation effects with node-chain WaveShaper graphs using shared helpers. Ship each effect via strict TDD: failing tests, minimal implementation, green tests, then refactor.

**Tech Stack:** React 18, TypeScript strict, Vite, Web Audio API/AudioWorklet, Zustand, Vitest, Playwright.

---

## File Structure Map

- Modify: `src/audio/effects/types.ts`
- Modify: `src/audio/effects/registry.ts`
- Create: `src/audio/effects/timeCtrlDly/definition.ts`
- Create: `src/audio/effects/timeCtrlDly/panel.tsx`
- Create: `src/audio/effects/tapeEcho/definition.ts`
- Create: `src/audio/effects/tapeEcho/panel.tsx`
- Create: `src/audio/effects/overdrive/definition.ts`
- Create: `src/audio/effects/overdrive/panel.tsx`
- Create: `src/audio/effects/distortion/definition.ts`
- Create: `src/audio/effects/distortion/panel.tsx`
- Create: `src/audio/effects/wrmSaturator/definition.ts`
- Create: `src/audio/effects/wrmSaturator/panel.tsx`
- Create: `src/audio/worklets/timeCtrlDly.worklet.ts`
- Create: `src/audio/worklets/tapeEcho.worklet.ts`
- Modify: `src/audio/graph.ts`
- Modify: `tests/unit/effects/registry.test.ts`
- Create: `tests/unit/effects/timeCtrlDly.test.ts`
- Create: `tests/unit/effects/tapeEcho.test.ts`
- Create: `tests/unit/effects/overdrive.test.ts`
- Create: `tests/unit/effects/distortion.test.ts`
- Create: `tests/unit/effects/wrmSaturator.test.ts`
- Modify: `tests/e2e/pedalboard.spec.ts`
- Create: `tests/integration/phase2-effects.spec.ts`

### Task 1: Type + Registry Surface

**Files:**
- Modify: `src/audio/effects/types.ts`
- Modify: `src/audio/effects/registry.ts`
- Test: `tests/unit/effects/registry.test.ts`

- [ ] **Step 1: Write failing registry/type tests first**

```ts
// tests/unit/effects/registry.test.ts
it('registers Phase 2 effects', () => {
  expect(registry.has('timeCtrlDly')).toBe(true)
  expect(registry.has('tapeEcho')).toBe(true)
  expect(registry.has('overdrive')).toBe(true)
  expect(registry.has('distortion')).toBe(true)
  expect(registry.has('wrmSaturator')).toBe(true)
})
```

- [ ] **Step 2: Run test to confirm failure**

Run: `npx vitest run tests/unit/effects/registry.test.ts`
Expected: FAIL with missing kinds.

- [ ] **Step 3: Add new kinds to type unions**

```ts
// src/audio/effects/types.ts (additions)
export type EffectKind =
  // existing kinds...
  | 'timeCtrlDly' | 'tapeEcho' | 'overdrive' | 'distortion' | 'wrmSaturator'

// Slot union additions
| (SlotBase & { kind: 'timeCtrlDly'; params: { timeMs: number; feedback: number; mix: number; ducking: number } })
| (SlotBase & { kind: 'tapeEcho'; params: { timeMs: number; feedback: number; mix: number; wowFlutter: number; tone: number } })
| (SlotBase & { kind: 'overdrive'; params: { drive: number; tone: number; level: number; mix: number } })
| (SlotBase & { kind: 'distortion'; params: { drive: number; tone: number; level: number; mix: number } })
| (SlotBase & { kind: 'wrmSaturator'; params: { amount: number; bias: number; tone: number; mix: number; level: number } })
```

- [ ] **Step 4: Register new definitions in canonical order**

```ts
// src/audio/effects/registry.ts (append in desired menu order)
import './timeCtrlDly/definition'
import './tapeEcho/definition'
import './overdrive/definition'
import './distortion/definition'
import './wrmSaturator/definition'
```

- [ ] **Step 5: Re-run registry test**

Run: `npx vitest run tests/unit/effects/registry.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/audio/effects/types.ts src/audio/effects/registry.ts tests/unit/effects/registry.test.ts
git commit -m "feat: add phase2 effect kinds and registry wiring"
```

### Task 2: `timeCtrlDly` Worklet DSP + Definition + Panel

**Files:**
- Create: `src/audio/worklets/timeCtrlDly.worklet.ts`
- Create: `src/audio/effects/timeCtrlDly/definition.ts`
- Create: `src/audio/effects/timeCtrlDly/panel.tsx`
- Modify: `src/audio/graph.ts`
- Test: `tests/unit/effects/timeCtrlDly.test.ts`

- [ ] **Step 1: Write failing DSP tests**

```ts
// tests/unit/effects/timeCtrlDly.test.ts
it('mix=1 feedback=0 emits delayed impulse at expected sample index', () => {})
it('feedback decays geometrically', () => {})
it('mix=0 is bypass identity', () => {})
it('clamps out-of-range params safely', () => {})
it('stereo channels remain independent', () => {})
```

- [ ] **Step 2: Run failing tests**

Run: `npx vitest run tests/unit/effects/timeCtrlDly.test.ts`
Expected: FAIL (missing processor/module).

- [ ] **Step 3: Implement minimal worklet processor**

```ts
// src/audio/worklets/timeCtrlDly.worklet.ts
class TimeCtrlDlyProcessor extends AudioWorkletProcessor {
  // ring buffer, param clamp, independent L/R delay lines
}
registerProcessor('timeCtrlDly', TimeCtrlDlyProcessor)
export { TimeCtrlDlyProcessor }
```

- [ ] **Step 4: Implement effect definition + panel + worklet load**

```ts
// src/audio/effects/timeCtrlDly/definition.ts
const def: EffectDefinition<'timeCtrlDly'> = {
  kind: 'timeCtrlDly',
  displayName: 'TimeCtrlDly',
  defaultParams: { timeMs: 280, feedback: 0.35, mix: 0, ducking: 0.2 },
  isNeutral: (p) => p.mix < 0.05,
  build(ctx, params) {
    const node = new AudioWorkletNode(ctx, 'timeCtrlDly')
    node.port.postMessage(params)
    return { input: node, output: node, apply: (p) => node.port.postMessage(p), dispose: () => node.disconnect() }
  },
  Panel: TimeCtrlDlyPanel,
}
```

```ts
// src/audio/graph.ts (loadWorklets)
await ctx.audioWorklet.addModule(timeCtrlDlyUrl)
```

- [ ] **Step 5: Implement panel with relative slider rows + debounce**

```tsx
// src/audio/effects/timeCtrlDly/panel.tsx
// four slider rows: timeMs, feedback, mix, ducking using useDebouncedCallback(onChange, 300)
```

- [ ] **Step 6: Re-run unit tests**

Run: `npx vitest run tests/unit/effects/timeCtrlDly.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/audio/worklets/timeCtrlDly.worklet.ts src/audio/effects/timeCtrlDly src/audio/graph.ts tests/unit/effects/timeCtrlDly.test.ts
git commit -m "feat: add timeCtrlDly effect with worklet and tests"
```

### Task 3: `tapeEcho` Worklet DSP + Definition + Panel

**Files:**
- Create: `src/audio/worklets/tapeEcho.worklet.ts`
- Create: `src/audio/effects/tapeEcho/definition.ts`
- Create: `src/audio/effects/tapeEcho/panel.tsx`
- Modify: `src/audio/graph.ts`
- Test: `tests/unit/effects/tapeEcho.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// tests/unit/effects/tapeEcho.test.ts
it('supports delayed impulse and feedback decay', () => {})
it('wowFlutter modulation changes delay tap trajectory deterministically under fixed seed', () => {})
it('mix=0 bypass identity', () => {})
it('param clamps guard invalid message values', () => {})
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/unit/effects/tapeEcho.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement minimal tape echo processor**

```ts
// src/audio/worklets/tapeEcho.worklet.ts
class TapeEchoProcessor extends AudioWorkletProcessor {
  // delay line + low-pass tone stage + subtle wow/flutter modulation
}
registerProcessor('tapeEcho', TapeEchoProcessor)
export { TapeEchoProcessor }
```

- [ ] **Step 4: Implement definition/panel and load worklet**

```ts
// src/audio/effects/tapeEcho/definition.ts
defaultParams: { timeMs: 320, feedback: 0.45, mix: 0, wowFlutter: 0.15, tone: 0.6 }
isNeutral: (p) => p.mix < 0.05
```

```tsx
// src/audio/effects/tapeEcho/panel.tsx
// five debounced slider rows in div.relative containers
```

```ts
// src/audio/graph.ts
await ctx.audioWorklet.addModule(tapeEchoUrl)
```

- [ ] **Step 5: Re-run tests**

Run: `npx vitest run tests/unit/effects/tapeEcho.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/audio/worklets/tapeEcho.worklet.ts src/audio/effects/tapeEcho src/audio/graph.ts tests/unit/effects/tapeEcho.test.ts
git commit -m "feat: add tapeEcho effect with worklet and tests"
```

### Task 4: `overdrive` Node-Chain Effect

**Files:**
- Create: `src/audio/effects/overdrive/definition.ts`
- Create: `src/audio/effects/overdrive/panel.tsx`
- Test: `tests/unit/effects/overdrive.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// tests/unit/effects/overdrive.test.ts
it('mix=0 is bypass identity', () => {})
it('drive increases non-linearity while staying bounded', () => {})
it('output level obeys level control', () => {})
```

- [ ] **Step 2: Run failing tests**

Run: `npx vitest run tests/unit/effects/overdrive.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement minimal overdrive definition**

```ts
// src/audio/effects/overdrive/definition.ts
// compose input gain -> waveshaper -> tone filter -> output level -> dry/wet mix
// defaultParams: { drive: 0.35, tone: 0.5, level: 0.8, mix: 0 }
// isNeutral: (p) => p.mix < 0.05
```

- [ ] **Step 4: Implement panel**

```tsx
// src/audio/effects/overdrive/panel.tsx
// drive/tone/level/mix slider rows with debounce 300ms
```

- [ ] **Step 5: Re-run tests**

Run: `npx vitest run tests/unit/effects/overdrive.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/audio/effects/overdrive tests/unit/effects/overdrive.test.ts
git commit -m "feat: add overdrive effect and tests"
```

### Task 5: `distortion` Node-Chain Effect

**Files:**
- Create: `src/audio/effects/distortion/definition.ts`
- Create: `src/audio/effects/distortion/panel.tsx`
- Test: `tests/unit/effects/distortion.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// tests/unit/effects/distortion.test.ts
it('mix=0 is bypass identity', () => {})
it('high drive produces stronger clipping than overdrive baseline', () => {})
it('clamps unsafe params', () => {})
```

- [ ] **Step 2: Run failing tests**

Run: `npx vitest run tests/unit/effects/distortion.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement minimal distortion definition**

```ts
// src/audio/effects/distortion/definition.ts
// harder transfer curve than overdrive, with shared tone/level/mix plumbing
// defaultParams: { drive: 0.5, tone: 0.55, level: 0.75, mix: 0 }
```

- [ ] **Step 4: Implement panel**

```tsx
// src/audio/effects/distortion/panel.tsx
// drive/tone/level/mix
```

- [ ] **Step 5: Re-run tests**

Run: `npx vitest run tests/unit/effects/distortion.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/audio/effects/distortion tests/unit/effects/distortion.test.ts
git commit -m "feat: add distortion effect and tests"
```

### Task 6: `wrmSaturator` Node-Chain Effect

**Files:**
- Create: `src/audio/effects/wrmSaturator/definition.ts`
- Create: `src/audio/effects/wrmSaturator/panel.tsx`
- Test: `tests/unit/effects/wrmSaturator.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// tests/unit/effects/wrmSaturator.test.ts
it('mix=0 bypass identity', () => {})
it('bias shifts asymmetry predictably', () => {})
it('amount control increases harmonic coloration while bounded', () => {})
```

- [ ] **Step 2: Run failing tests**

Run: `npx vitest run tests/unit/effects/wrmSaturator.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement minimal definition**

```ts
// src/audio/effects/wrmSaturator/definition.ts
// asymmetric waveshaper with bias pre-offset + tone + level + dry/wet
// defaultParams: { amount: 0.4, bias: 0, tone: 0.5, mix: 0, level: 0.8 }
```

- [ ] **Step 4: Implement panel**

```tsx
// src/audio/effects/wrmSaturator/panel.tsx
// amount/bias/tone/mix/level
```

- [ ] **Step 5: Re-run tests**

Run: `npx vitest run tests/unit/effects/wrmSaturator.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/audio/effects/wrmSaturator tests/unit/effects/wrmSaturator.test.ts
git commit -m "feat: add wrmSaturator effect and tests"
```

### Task 7: Integration Spec for Phase 2 Effects

**Files:**
- Create: `tests/integration/phase2-effects.spec.ts`

- [ ] **Step 1: Write failing integration tests**

```ts
// tests/integration/phase2-effects.spec.ts
test('offline render: timeCtrlDly produces delayed energy', async () => {})
test('offline render: tapeEcho produces tail beyond dry segment', async () => {})
```

- [ ] **Step 2: Run failing integration tests**

Run: `npm run test:integration -- tests/integration/phase2-effects.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement minimal fixtures/assertions and effect setup**

```ts
// create deterministic source buffer and assert non-silent delayed/tail regions
```

- [ ] **Step 4: Re-run integration tests**

Run: `npm run test:integration -- tests/integration/phase2-effects.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/integration/phase2-effects.spec.ts
git commit -m "test: add integration coverage for phase2 effects"
```

### Task 8: E2E Pedalboard Coverage Update

**Files:**
- Modify: `tests/e2e/pedalboard.spec.ts`

- [ ] **Step 1: Write failing e2e assertion paths**

```ts
// tests/e2e/pedalboard.spec.ts
// add one flow: add TimeCtrlDly, toggle off/on, remove, verify card lifecycle in UI
```

- [ ] **Step 2: Run failing e2e test**

Run: `npm run test:e2e -- tests/e2e/pedalboard.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement stable selectors/assertions for new effect card**

```ts
// prefer role/text selectors used by existing pedalboard tests
```

- [ ] **Step 4: Re-run e2e**

Run: `npm run test:e2e -- tests/e2e/pedalboard.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/pedalboard.spec.ts
git commit -m "test: extend pedalboard e2e for phase2 effect lifecycle"
```

### Task 9: Full Verification Gate (Pristine Output)

**Files:**
- Modify if needed based on failures: exact files from prior tasks

- [ ] **Step 1: Run typecheck**

Run: `npm run typecheck`
Expected: PASS with no warnings/noise.

- [ ] **Step 2: Run unit suite**

Run: `npm test`
Expected: PASS with no warnings/noise.

- [ ] **Step 3: Run build**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 4: Run integration suite**

Run: `npm run test:integration`
Expected: PASS.

- [ ] **Step 5: Run e2e suite**

Run: `npm run test:e2e`
Expected: PASS.

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "feat: ship phase2 effects with full coverage"
```

## Self-Review Results
- Spec coverage: all five effects, registry wiring, panel conventions, delay worklet requirement, and all three testing layers are mapped to explicit tasks.
- Placeholder scan: no TBD/TODO/FIXME placeholders.
- Type consistency: effect kind and param names are consistent across type/definition/panel/test tasks.
