import { propagate } from '@orbital/engine';
import { describe, expect, it } from 'vitest';
import { decimate, revolutionStarts } from '../sim/display';
import { buildRun, PRESETS, type Scenario } from '../sim/scenario';
import { packScenePositions } from './frame';
import { segmentPositions } from './segment';

/** The segments as the worker builds them (sim.worker.ts). */
function computed(scenario: Scenario, bound: boolean) {
  const b = buildRun(scenario);
  if (!b.ok) throw new Error(b.message);
  const { x, y, status } = propagate([...b.run.r0], [...b.run.v0], b.run.dt, b.run.nSteps);
  const bounds = bound && status === 'completed' ? [...revolutionStarts(x, y)] : [0];
  const segments = bounds.map((lo, i) => {
    const hi = i + 1 < bounds.length ? (bounds[i + 1] as number) : x.length - 1;
    return { lo, hi, ...decimate(x, y, lo, hi) };
  });
  return { x, y, segments };
}

describe('geometry of the drawn revolution (ADR-0005 R4)', () => {
  it('is exactly what building every revolution in advance gave: same vertices, both ways', () => {
    for (const [id, bound] of [
      ['V0', true],
      ['E1', true],
      ['P2', true],
      ['I1', false],
      ['X1', false],
    ] as const) {
      const r = computed(PRESETS[id].scenario, bound);
      const forward = r.segments.map((s) => packScenePositions(r.x, r.y, s.indices));
      const reversed = r.segments.map((s) =>
        packScenePositions(r.x, r.y, Int32Array.from(s.indices).reverse()),
      );
      // In any order, as scrubbing asks for them.
      for (const si of [...r.segments.keys()].reverse()) {
        const got = segmentPositions(r, si);
        expect(got.si).toBe(si);
        expect(got.forward).toEqual(forward[si]);
        expect(got.reversed).toEqual(reversed[si]);
      }
    }
  });
  it('leaves the run untouched', () => {
    const r = computed(PRESETS.E1.scenario, true);
    const indices = Int32Array.from(r.segments[0]?.indices ?? []);
    segmentPositions(r, 0);
    expect(r.segments[0]?.indices).toEqual(indices);
  });
});
