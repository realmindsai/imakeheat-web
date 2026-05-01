// ABOUTME: Shared modulation helpers for phase accumulation and basic LFO shapes.
// ABOUTME: Provides wrapped phase math plus sine/triangle oscillators for effect worklets.

export function advancePhase(phase: number, delta: number): number {
  const next = phase + delta
  return ((next % 1) + 1) % 1
}

export function lfoSine(phase: number): number {
  return Math.sin(2 * Math.PI * phase)
}

export function lfoTriangle(phase: number): number {
  const wrapped = ((phase % 1) + 1) % 1
  return 1 - 4 * Math.abs(wrapped - 0.5)
}
