// ABOUTME: Phase III modulation integration gate — deterministic offline render for fixed chain and source.
// ABOUTME: Verifies same input+params produce near-identical output across two renders.

import { test, expect } from '@playwright/test'
import type { Chain } from '../../src/audio/effects/types'

const SR = 48000

function buildSource(): number[] {
  const a = new Float32Array(SR)
  a[0] = 1
  for (let i = 1; i < a.length; i++) {
    a[i] = Math.sin((2 * Math.PI * 440 * i) / SR) * 0.25
  }
  return Array.from(a)
}

test('phase3 modulation chain renders deterministically', async ({ page }) => {
  await page.goto('/tests/integration/index.html')
  await expect(page.locator('#status')).toHaveText('ready')

  const source = buildSource()
  const chain: Chain = [
    { id: 'ch', kind: 'chorus', enabled: true, params: { rateHz: 0.8, depth: 0.4, mix: 0.3, waveform: 'sine' } },
    { id: 'fl', kind: 'flanger', enabled: true, params: { rateHz: 0.5, depth: 0.3, feedback: 0.2, mix: 0.25, waveform: 'triangle' } },
    { id: 'tp', kind: 'tremoloPan', enabled: true, params: { mode: 'pan', rateHz: 3.5, depth: 0.6, waveform: 'sine', stereoPhaseDeg: 180, mix: 1 } },
  ]

  const runRender = async () => {
    return await page.evaluate(async ({ src, c }) => {
      return await window.__run({
        kind: 'render',
        sourcePcm: [src, src],
        sampleRate: 48000,
        chain: c,
        trim: { startSec: 0, endSec: 1 },
      })
    }, { src: source, c: chain })
  }

  const a = await runRender()
  const b = await runRender()

  expect(a.length).toBe(b.length)
  expect(a.pcm.length).toBe(2)
  expect(b.pcm.length).toBe(2)

  let maxDiff = 0
  for (let ch = 0; ch < 2; ch++) {
    for (let i = 0; i < a.pcm[ch].length; i++) {
      const d = Math.abs(a.pcm[ch][i] - b.pcm[ch][i])
      if (d > maxDiff) maxDiff = d
    }
  }

  expect(maxDiff).toBeLessThan(1e-6)
})
