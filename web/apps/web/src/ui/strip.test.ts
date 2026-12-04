import { describe, expect, it } from 'vitest';
import { propagate } from '@orbital/engine';
import { runDiagnostics } from '../sim/diagnostics';
import { buildRun, PRESETS } from '../sim/scenario';
import { testResult } from '../sim/testResult';
import {
  altitudeAt,
  altitudeEnvelope,
  altitudeScale,
  envelope,
  envelopePath,
  kmLabel,
  MIN_SPAN_KM,
  niceStep,
  timeTicks,
} from './strip';

describe('altitude strip scale (WA-6B requirement 6)', () => {
  it('does not stretch a few-km wobble across the strip: V0 sits on a 0–1 000 km scale', () => {
    const s = altitudeScale(397.8, 403.7);
    expect(s).toEqual({ lo: 0, hi: 1000, step: 500 });
    // The wobble covers under 1 % of the height.
    expect((403.7 - 397.8) / (s.hi - s.lo)).toBeLessThan(0.01);
  });
  it('spans at least the floor, or 10 % of the altitude at GEO', () => {
    const s = altitudeScale(35_780, 35_792);
    expect(s.hi - s.lo).toBeGreaterThanOrEqual(0.1 * 35_792);
    expect(s.lo).toBeLessThanOrEqual(35_780);
    expect(s.hi).toBeGreaterThanOrEqual(35_792);
  });
  it('fits a large range on round bounds (E1 apsides, X1 escape)', () => {
    expect(altitudeScale(400, 4003.567)).toEqual({ lo: 0, hi: 5000, step: 1000 });
    const x = altitudeScale(400, 212_345);
    expect(x.lo).toBe(0);
    expect(x.hi).toBeGreaterThanOrEqual(212_345);
    expect(x.hi % x.step).toBe(0);
  });
  it('keeps 0 as the baseline for an impact that stops just under the surface', () => {
    expect(altitudeScale(-0.4, 400).lo).toBe(0);
    expect(altitudeScale(-300, 400).lo).toBeLessThan(0);
  });
  it('always contains the data and spans at least MIN_SPAN_KM', () => {
    for (const [a, b] of [
      [0, 1],
      [100, 100],
      [5000, 5100],
      [100, 99_000],
    ] as const) {
      const s = altitudeScale(a, b);
      expect(s.lo).toBeLessThanOrEqual(a);
      expect(s.hi).toBeGreaterThanOrEqual(b);
      expect(s.hi - s.lo).toBeGreaterThanOrEqual(MIN_SPAN_KM);
    }
  });
});

describe('envelope', () => {
  it('keeps every extreme of a fast oscillation', () => {
    const v = Float64Array.from({ length: 10_000 }, (_, k) => 400 + 4 * Math.sin(k));
    const e = envelope(v, 100);
    expect(Math.max(...e.max)).toBeCloseTo(Math.max(...v), 6);
    expect(Math.min(...e.min)).toBeCloseTo(Math.min(...v), 6);
  });
  it('draws a path inside the frame', () => {
    const v = Float64Array.from({ length: 50 }, (_, k) => k * 10);
    const d = envelopePath(envelope(v, 10), { lo: 0, hi: 1000, step: 500 }, 200, 40);
    const ys = [...d.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(40);
  });
});

describe('labels and ticks', () => {
  it('formats axis values', () => {
    expect(kmLabel(35_000)).toBe('35 000');
    expect(kmLabel(0)).toBe('0');
    expect(niceStep(240)).toBe(500);
  });
  it('picks a readable time unit', () => {
    expect(timeTicks(15_818).unit).toBe('h');
    expect(timeTicks(86_400).unit).toBe('h');
    expect(timeTicks(1500).unit).toBe('min');
  });
});

describe('altitude envelope without a per-sample array', () => {
  it('equals the envelope of every sample computed first, for any column count', () => {
    const r = testResult(3, 5003);
    const all = Float64Array.from({ length: r.x.length }, (_, k) => altitudeAt(r, k));
    for (const cols of [1, 7, 320, 5003, 9000])
      expect(altitudeEnvelope(r, cols)).toEqual(envelope(all, cols));
  });
});

describe('altitude range', () => {
  it("is the worker's measured range: exactly the extremes of every sample", () => {
    for (const id of ['V0', 'E1', 'I1', 'P2'] as const) {
      const b = buildRun(PRESETS[id].scenario);
      if (!b.ok) throw new Error(b.message);
      const t = propagate([...b.run.r0], [...b.run.v0], b.run.dt, b.run.nSteps);
      let min = Infinity;
      let max = -Infinity;
      for (let k = 0; k < t.x.length; k++) {
        const a = altitudeAt(t, k);
        min = Math.min(min, a);
        max = Math.max(max, a);
      }
      const d = runDiagnostics({ ...t }); // frees only its own temporaries
      expect(d.altMinRun / 1000).toBe(min);
      expect(d.altMaxRun / 1000).toBe(max);
    }
  });
});
