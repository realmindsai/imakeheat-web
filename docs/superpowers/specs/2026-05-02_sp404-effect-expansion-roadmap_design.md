# SP-404 Effect Expansion Roadmap

**Date:** 2026-05-02
**Status:** Draft
**Repo:** `imakeheat-web`
**Depends on:** `docs/superpowers/specs/2026-04-30-pedalboard-effects-design.md`
**Reference:** `docs/reference/SP-404mk2_effects.md`

## 1. Goal

Expand the pedalboard toward a pragmatic SP-404MK2-inspired effect set without breaking the current chain model, offline render guarantees, or deterministic testability.

This is not a literal port of every Roland effect. This is a staged roadmap that prioritizes effects that fit the existing architecture and postpones the ones that do not.

## 2. Current Baseline

The repo already ships these effect kinds:

- `crusher`
- `srhold`
- `pitch`
- `filter`
- `echo`
- `reverb`
- `vinyl303`
- `vinyl404`
- `cassette`

The most important implication is that `time stretch` already exists materially inside the current `pitch` slot, because the slot exposes both `semitones` and `speed` and delegates the DSP to the upstream WSOLA/SoundTouch player.

## 3. Design Rules

1. Prefer one user-visible effect kind per user-visible pedalboard slot.
2. Prefer deterministic DSP for effects with modulation, randomness, or stateful coloration.
3. Keep chain order honest. Do not implement a visible slot by secretly routing through unrelated hidden effects.
4. Do not build a second pitch/time-stretch engine in parallel with the existing WSOLA path.
5. Defer effects that primarily want gesture semantics, BPM state, or live input analysis.

## 4. Non-goals

- Perfect circuit-accurate Roland emulation
- Full parity with every SP-404MK2 bus mode or front-panel shortcut
- Input-FX parity in the pedalboard
- BPM-synced performance semantics in the first expansion wave
- A second independent time-stretch subsystem

## 5. Feasibility Categories

### 5.1 Immediate fit

These effects fit the current architecture cleanly:

- `Filter+Drive`
- `Isolator`
- `Lo-fi`
- `Equalizer`
- `Compressor`
- `Overdrive`
- `Distortion`
- `Tape Echo`
- `Sync Delay`
- `TimeCtrlDly`
- `Chorus`
- `JUNO Chorus`
- `Flanger`
- `Phaser`
- `Tremolo/Pan`
- `Wah`
- `Super Filter`
- `Ring Mod`
- `Resonator`
- `SBF`

### 5.2 Borderline but feasible

These are still plausible, but more stateful or transport-adjacent:

- `Downer`
- `Stopper`
- `Slicer`

### 5.3 Defer until architecture expands

These should not be squeezed into the current model prematurely:

- `DJFX Looper`
- `Scatter`
- `Ha-Dou`
- `Ko-Da-Ma`
- `Zan-Zou`
- `To-Gu-Ro`
- `Chromatic PS`
- `Hyper-Reso`

### 5.4 Out of scope for the pedalboard expansion

- `Auto Pitch`
- `Vocoder`
- `Harmony`
- `Gt Amp Sim`

## 6. Time Stretch

### 6.1 Current state

The existing `pitch` slot already owns:

- semitone shift
- independent playback speed
- upstream WSOLA-based stretch behavior

### 6.2 Roadmap stance

Do not add `time stretch` as a new effect kind.

Instead:

- rename or reframe `pitch` as `Pitch / Stretch`
- improve slider copy and presets
- keep the current DSP path
- revisit only later whether stretch must move from upstream transport control into the visible chain itself

### 6.3 Why this matters

If `Chromatic PS` or other pitch-family effects are added before this is clarified, the repo risks supporting two overlapping pitch/time models with inconsistent semantics.

## 7. Recommended Phases

### Phase 0: Productize Pitch / Stretch

Scope:

- display-name and UX cleanup
- preset ideas like `half-time`, `double-time`, `chipmunk`, `slowed`
- strengthen tests and docs

### Phase 1: Utility / Tone Pack

Scope:

- `Filter+Drive`
- `Isolator`
- `Lo-fi`
- `Equalizer`
- `Compressor`

### Phase 2: Delay / Drive Pack

Scope:

- `Tape Echo`
- one delay variant from `Sync Delay` or `TimeCtrlDly`
- `Overdrive`
- `Distortion`
- `WrmSaturator`

### Phase 3: Modulation Pack

Scope:

- `Chorus`
- `JUNO Chorus`
- `Flanger`
- `Phaser`
- `Tremolo/Pan`
- `Wah`

### Phase 4: Resonance / Character Pack

Scope:

- `Super Filter`
- `Ring Mod`
- `Resonator`
- `SBF`

### Phase 5: Transport-Adjacent Pack

Scope:

- `Downer`
- `Stopper`
- `Slicer`

### Phase 6: Performance-Effects Architecture

Revisit:

- `DJFX Looper`
- `Scatter`
- `Ha-Dou`
- `Ko-Da-Ma`
- `Zan-Zou`
- `To-Gu-Ro`
- `Chromatic PS`
- `Hyper-Reso`

## 8. Shared Implementation Backbone

Before multiple new packs land, the DSP surface should be organized into reusable helpers:

- `mod-core.ts` for LFOs, smoothing, and stereo-safe phase control
- `filter-core.ts` for one-pole and state-variable helpers
- `drive-core.ts` for clipping, saturation, and output trim helpers
- optional `tempo-core.ts` only if BPM-aware behavior becomes real scope

This mirrors the value `vintage-core.ts` already provided for the vinyl and cassette effects.

## 9. Testing Strategy

Every new effect kind should ship with four layers:

- unit tests for neutral transparency and parameter-direction checks
- integration tests for offline measurable behavior
- e2e coverage for add-menu, panel labels, and export/restore persistence
- build/typecheck verification at the end of each batch

## 10. Success Condition

The expansion is successful if the app gains a broader SP-inspired sound palette while preserving:

- deterministic offline renders
- honest chain semantics
- simple effect-slot mental models
- stable testability across unit, integration, and e2e layers

