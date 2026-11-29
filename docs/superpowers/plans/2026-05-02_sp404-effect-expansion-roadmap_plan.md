# SP-404 Effect Expansion Roadmap Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan phase-by-phase. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand `imakeheat-web` from the current nine-slot pedalboard into a broader SP-inspired effect system while preserving deterministic renders, honest chain semantics, and the current testable slot architecture.

**Architecture:** Continue using one `EffectKind` + one `definition.ts` + one `panel.tsx` + one DSP implementation per user-visible slot. Build the next waves in coherent packs instead of single unrelated effects. Treat `Pitch / Stretch` as an enhancement of the existing `pitch` slot, not a new engine.

**Tech Stack:** TypeScript, React 18, Zustand, Web Audio API + AudioWorklet, Vite, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-05-02_sp404-effect-expansion-roadmap_design.md`
**Reference:** `docs/reference/SP-404mk2_effects.md`

---

## Planning Rules

- Keep implementation in packs with shared DSP concerns.
- Do not add deferred performance effects until the earlier packs are stable.
- Do not add `Chromatic PS` or `Hyper-Reso` until the product decision around `Pitch / Stretch` is settled.
- Prefer deterministic worklets for any effect with modulation, state, or nonlinear coloration.

---

## Phase 0: Normalize docs and productize Pitch / Stretch

### Outcome

The effect catalog is normalized, and the existing `pitch` slot is reframed as the app's time-stretch surface instead of appearing like pitch-only control.

### Files

- Modify: `docs/reference/SP-404mk2_effects.md`
- Create: `docs/superpowers/specs/2026-05-02_sp404-effect-expansion-roadmap_design.md`
- Create: `docs/superpowers/plans/2026-05-02_sp404-effect-expansion-roadmap_plan.md`
- Modify: `src/audio/effects/pitch/definition.ts`
- Modify: `src/audio/effects/pitch/panel.tsx`
- Modify: `src/screens/EffectsRack.tsx` if display copy needs adjustment
- Modify: `tests/e2e/speed-slider.spec.ts`
- Modify: `tests/unit` and `tests/integration` only where copy or naming assumptions change

- [ ] Rename or reframe `Pitch` as `Pitch / Stretch` in user-facing copy.
- [ ] Add one or more obvious speed presets or helper affordances if the UI can support them cleanly.
- [ ] Keep the underlying `kind: 'pitch'` stable unless there is a strong migration reason not to.
- [ ] Re-run unit, integration, e2e, and build after copy changes.

---

## Phase 1: Utility / Tone Pack

### Target effects

- `Filter+Drive`
- `Isolator`
- `Lo-fi`
- `Equalizer`
- `Compressor`

### Why this pack first

- Strong value
- Low architecture risk
- Clear slot-local semantics
- Easy to explain in the UI

### Common work

- Add new `EffectKind` variants
- Add slot unions and default params
- Add registry entries and panels
- Implement DSP with deterministic behavior
- Add unit/integration/e2e coverage for each effect

### Suggested sequencing

- [ ] `Filter+Drive`
- [ ] `Lo-fi`
- [ ] `Compressor`
- [ ] `Equalizer`
- [ ] `Isolator`

### Shared implementation notes

- `Filter+Drive` can reuse current filter ideas plus soft saturation.
- `Lo-fi` should not just alias current `crusher` + `srhold`; it needs its own slot semantics and UI.
- `Equalizer` and `Isolator` may be good first candidates for a small shared filter/EQ helper layer.

---

## Phase 2: Delay / Drive Pack

### Target effects

- `Tape Echo`
- `Sync Delay` or `TimeCtrlDly`
- `Overdrive`
- `Distortion`
- `WrmSaturator`

### Why this pack second

- Reuses existing echo/reverb and vintage DSP patterns
- Adds obvious SP-style character quickly
- Still fits the current architecture well

### Suggested sequencing

- [ ] `Tape Echo`
- [ ] one controllable delay variant: `Sync Delay` or `TimeCtrlDly`
- [ ] `Overdrive`
- [ ] `Distortion`
- [ ] `WrmSaturator`

### Decision point

- Pick either `Sync Delay` or `TimeCtrlDly` first.
- If there is still no BPM model, prefer `TimeCtrlDly`.
- If BPM support lands earlier than expected, `Sync Delay` becomes viable.

---

## Phase 3: Modulation Pack

### Target effects

- `Chorus`
- `JUNO Chorus`
- `Flanger`
- `Phaser`
- `Tremolo/Pan`
- `Wah`

### Why this pack third

- Good user-facing breadth
- Strong reuse potential through a modulation helper layer
- No major transport redesign required

### Shared groundwork

- [ ] Create `src/audio/worklets/mod-core.ts`
- [ ] Move shared LFO, smoothing, and stereo-safe modulation primitives there

### Suggested sequencing

- [ ] `Chorus`
- [ ] `JUNO Chorus`
- [ ] `Flanger`
- [ ] `Phaser`
- [ ] `Tremolo/Pan`
- [ ] `Wah`

---

## Phase 4: Resonance / Character Pack

### Target effects

- `Super Filter`
- `Ring Mod`
- `Resonator`
- `SBF`

### Why this pack fourth

- These are feasible, but parameter design and tuning are trickier.
- They benefit from the earlier helper infrastructure.

### Shared groundwork

- [ ] Create `filter-core.ts` if the previous phases have not already forced one
- [ ] Create `drive-core.ts` if nonlinear helpers are duplicated

### Suggested sequencing

- [ ] `Ring Mod`
- [ ] `Super Filter`
- [ ] `Resonator`
- [ ] `SBF`

---

## Phase 5: Transport-Adjacent Pack

### Target effects

- `Downer`
- `Stopper`
- `Slicer`

### Why these are later

- They are more stateful and more transport-adjacent.
- They are more likely to reveal constraints in the current live/offline symmetry.

### Suggested sequencing

- [ ] `Stopper`
- [ ] `Downer`
- [ ] `Slicer`

### Risk

- If these effects start fighting the current chain model, stop and write a targeted design spec instead of forcing them through.

---

## Phase 6: Performance-Effects Architecture

### Deferred effects

- `DJFX Looper`
- `Scatter`
- `Ha-Dou`
- `Ko-Da-Ma`
- `Zan-Zou`
- `To-Gu-Ro`
- `Chromatic PS`
- `Hyper-Reso`

### Prerequisite questions

- Should the repo support BPM as a first-class global state?
- Should there be a dedicated performance-effects lane distinct from tone-shaping slots?
- Should pitch-family performance effects continue to route through the current upstream WSOLA path or not?

- [ ] Do not begin this phase until those questions are answered in a new design spec.

---

## Cross-Cutting Deliverables Per Effect

For every new effect kind:

- [ ] add type definitions and defaults
- [ ] add registry entry
- [ ] add panel component
- [ ] add DSP implementation
- [ ] add neutral-bypass logic
- [ ] add rack value label
- [ ] add persistence coverage
- [ ] add export/restore coverage
- [ ] add unit tests
- [ ] add integration tests
- [ ] add e2e coverage
- [ ] run `npm run typecheck`
- [ ] run `npm test`
- [ ] run `npm run test:integration`
- [ ] run `npm run test:e2e`
- [ ] run `npm run build`

---

## Recommended Build Order

1. Productize `Pitch / Stretch`
2. `Filter+Drive`
3. `Lo-fi`
4. `Compressor`
5. `Equalizer`
6. `Tape Echo`
7. `Overdrive`
8. `Distortion`
9. `WrmSaturator`
10. `Chorus`
11. `JUNO Chorus`
12. `Flanger`
13. `Phaser`
14. `Tremolo/Pan`
15. `Wah`
16. `Super Filter`
17. `Ring Mod`
18. `Resonator`
19. `SBF`
20. `Stopper`
21. `Downer`
22. `Slicer`

If a later effect starts needing a different architectural model, stop the sequence and write the new design doc before continuing.

