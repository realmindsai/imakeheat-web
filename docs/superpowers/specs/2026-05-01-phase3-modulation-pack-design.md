# Phase 3 Modulation Pack Design

**Date:** 2026-05-01
**Status:** Drafted with user approval
**Repo:** `imakeheat-web`
**Depends on:** `docs/superpowers/specs/2026-05-01-phase2-effects-design.md`

## Scope

Phase III ships six new modulation effects as independent slot kinds:

- `chorus`
- `junoChorus`
- `flanger`
- `phaser`
- `tremoloPan`
- `wah`

User-validated constraints:

- Include all six effects in this phase.
- `junoChorus` is a full-parameter effect (not a preset-locked variant).
- `tremoloPan` is one slot kind with an internal mode switch.
- Rate controls are Hz-only in this phase (no BPM sync).

## Goals

- Expand modulation palette without changing engine/store/router contracts.
- Keep deterministic live/offline behavior via shared DSP primitives.
- Preserve slot independence and current registry-driven architecture.
- Ship complete unit, integration, and e2e coverage.

## Non-goals

- BPM-synced modulation and note-division timing.
- New transport clock, tempo store, or tempo-core subsystem.
- Cross-slot hidden routing or multi-slot coupling.
- Refactoring unrelated existing effects.

## Chosen Approach

Use a worklet-first modulation architecture with a shared `_shared/mod-core.ts` helper surface for LFO phase, waveforms, smoothing, and stereo phase control.

Why:

- It is most consistent with deterministic rendering and current effect evolution.
- It minimizes long-term drift between modulation effects.
- It keeps future BPM-sync extension straightforward without redesigning every effect.

## Type Surface

Update `src/audio/effects/types.ts`:

- Extend `EffectKind` with:
  - `chorus`
  - `junoChorus`
  - `flanger`
  - `phaser`
  - `tremoloPan`
  - `wah`
- Extend `Slot` union with concrete params for each kind.
- Add enum unions where needed for stable persistence:
  - `TremoloPanMode = 'tremolo' | 'pan'`
  - `ModWaveform = 'sine' | 'triangle'`
  - `WahMode = 'auto' | 'env'`

## Parameters

- `chorus`: `{ rateHz, depthMs, delayMs, feedback, mix, stereoPhaseDeg }`
- `junoChorus`: `{ rateHz, depthMs, delayMs, feedback, mix, stereoPhaseDeg, color }`
- `flanger`: `{ rateHz, depthMs, centerDelayMs, feedback, mix, stereoPhaseDeg }`
- `phaser`: `{ rateHz, depth, stages, feedback, mix, stereoPhaseDeg }`
- `tremoloPan`: `{ mode, rateHz, depth, waveform, stereoPhaseDeg, mix }`
- `wah`: `{ mode, rateHz, depth, q, baseFreq, mix }`

Parameter constraints:

- `rateHz` bounded to safe musical range (exact defaults/ranges set in implementation tests first).
- `mix` always `0..1`.
- feedback paths hard-clamped below instability.
- filter `q`, `baseFreq`, stage counts clamped to deterministic-safe ranges.

## Effect Modules

Create per-kind folders in `src/audio/effects/`:

- `chorus/{definition.ts,panel.tsx}`
- `junoChorus/{definition.ts,panel.tsx}`
- `flanger/{definition.ts,panel.tsx}`
- `phaser/{definition.ts,panel.tsx}`
- `tremoloPan/{definition.ts,panel.tsx}`
- `wah/{definition.ts,panel.tsx}`

Rules:

- Each `definition.ts` imports `register` from `../_internal`.
- `registry.ts` side-effect-imports each new definition in desired Add-menu order.
- Panels follow existing slider-overlay rule (`div.relative` per control row).
- No coupling between slot internals beyond shared helpers.

## Shared DSP Backbone

Add `src/audio/effects/_shared/mod-core.ts`:

- phase increment and wrapping
- waveform generators (`sine`, `triangle`)
- smoothing helpers for abrupt param changes
- stereo phase offset helpers

Use `_shared` helpers only for reusable logic. Effect-specific behavior remains local to each effect module/worklet.

## DSP Semantics

- `chorus`: short modulated delay with wet/dry mix and controllable stereo phase.
- `junoChorus`: chorus family behavior with full controls plus `color` voicing parameter.
- `flanger`: short comb-like delay modulation around center delay.
- `phaser`: staged phase network with modulated center and controllable feedback.
- `tremoloPan`:
  - `tremolo` mode: matched L/R amplitude modulation
  - `pan` mode: inverse-phase L/R modulation for auto-pan motion
- `wah`:
  - `auto` mode: LFO-driven filter movement
  - `env` mode: envelope follower-driven filter movement with smoothing

## Data Flow

No architecture changes:

- Panels dispatch param updates through existing `setSlotParams` path.
- Live path uses `engine.updateSlotParams` and existing chain rebuild semantics.
- Offline path uses existing registry-driven `renderOffline` path.
- Export/restore persists params through existing `chain` persistence behavior.

## Neutral and Safety Rules

Effect considered neutral when:

- slot `enabled` is false, or
- `mix < 0.05`, or
- modulation depth is effectively floor where the effect contributes no audible change.

Safety requirements:

- Clamp all incoming params at effect boundary.
- Validate worklet message payloads and fallback-clamp invalid values.
- Preserve stereo independence; never silently collapse to mono.

## Testing Strategy (TDD)

Every effect lands via failing tests first, minimal implementation, then refactor.

### Unit

Add:

- `tests/unit/effects/chorus.test.ts`
- `tests/unit/effects/junoChorus.test.ts`
- `tests/unit/effects/flanger.test.ts`
- `tests/unit/effects/phaser.test.ts`
- `tests/unit/effects/tremoloPan.test.ts`
- `tests/unit/effects/wah.test.ts`
- `tests/unit/effects/mod-core.test.ts`

Coverage focus:

- neutral transparency / bypass identity
- param clamp behavior
- bounded output
- channel behavior and stereo-phase expectations
- mode-switch behavior (`tremoloPan`, `wah`)
- deterministic modulation math in `mod-core`

### Integration

Add modulation-focused offline specs in `tests/integration/`:

- deterministic output checks for fixed chain+params
- order-sensitivity checks where modulation order affects measurable output

### E2E

Extend `tests/e2e/pedalboard.spec.ts` and related specs:

- add each Phase III effect from menu
- adjust representative parameters and verify visible/persistent state
- assert `tremoloPan` mode-switch UX and persistence
- validate export/restore retains new params

### Verification Gates

Required clean runs:

- `npm run typecheck`
- `npm test`
- `npm run test:integration`
- `npm run test:e2e`
- `npm run build`

## Rollout Plan

Land in three slices to limit PR risk:

1. Shared modulation core + `chorus` + `junoChorus`
2. `flanger` + `phaser`
3. `tremoloPan` + `wah` + registry/test consolidation

Each slice must leave all test layers green before moving to next slice.

## Risks and Mitigations

- Risk: modulation behavior divergence across effects.
  - Mitigation: centralize phase/waveform/smoothing primitives in `mod-core`.
- Risk: unstable envelope-following in `wah` env mode.
  - Mitigation: attack/release smoothing and bounded frequency mapping.
- Risk: phase-size complexity creates regression churn.
  - Mitigation: staged rollout with strict TDD and deterministic integration checks.

## Acceptance Criteria

- All six Phase III effects appear in Add menu with stable labels.
- Each panel functions with debounced param updates and mode controls where applicable.
- Live preview and offline render are deterministic and audibly functional.
- Export/restore round-trips all new parameters.
- Unit, integration, e2e, typecheck, and build gates pass cleanly.
