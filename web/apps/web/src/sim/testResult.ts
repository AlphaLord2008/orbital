/** Test helper: a RunResult with real, separately owned buffers (no physics). */
import type { RunResult } from './protocol';

export function testResult(id: number, n: number, nSteps = n - 1): RunResult {
  const ramp = (k: number) => Float64Array.from({ length: n }, (_, i) => i * k + id);
  const f32 = () => new Float32Array(n).fill(id);
  const bucket = () => new Float32Array(4);
  return {
    id,
    run: { r0: [7e6 + id, 0], v0: [0, 7500], dt: 1, nSteps, duration: nSteps },
    t: ramp(1),
    x: ramp(2),
    y: ramp(3),
    vx: ramp(4),
    vy: ramp(5),
    status: 'completed',
    tEnd: n - 1,
    revStarts: Int32Array.of(0),
    segments: [{ lo: 0, hi: n - 1, indices: Int32Array.of(0, n - 1), eps: 100 }],
    exact: {
      classification: 'bound',
      e: 0,
      periapsisRadius: 7e6,
      apoapsisRadius: 7e6,
      period: 5800,
      timeToSurface: null,
      available: true,
      unavailableReason: null,
    },
    exactPath: Float64Array.of(7e6, 0, 0, 7e6),
    diag: {
      eMaxSoFar: f32(),
      hMaxSoFar: f32(),
      rMaxSoFar: f32(),
      energyScale: 'eps0',
      eMin: bucket(),
      eMax: bucket(),
      rMin: bucket(),
      rMax: bucket(),
      firstPeriodRun: null,
      altMinRun: 0,
      altMaxRun: 0,
    },
    timing: { propagateMs: 0, displayMs: 0 },
  };
}
