import { propagate } from '@orbital/engine';
import { describe, expect, it } from 'vitest';
import { runCsv } from './csv';
import { ResultOwnership } from './lifetime';
import { buildRun, PRESETS } from './scenario';
import { testResult } from './testResult';

/** The WA-5 export written the plain way: one string, SI units, shortest round-trip decimals. */
function reference(r: {
  t: Float64Array;
  x: Float64Array;
  y: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
}) {
  let s = 't_s,x_m,y_m,vx_m_per_s,vy_m_per_s\n';
  for (let k = 0; k < r.x.length; k++)
    s += `${String(r.t[k])},${String(r.x[k])},${String(r.y[k])},${String(r.vx[k])},${String(r.vy[k])}\n`;
  return s;
}

describe('CSV export (WA-F15)', () => {
  it('is byte-for-byte the plain export for computed runs, an impact included', async () => {
    for (const id of ['V0', 'I1', 'P2'] as const) {
      const b = buildRun(PRESETS[id].scenario);
      if (!b.ok) throw new Error(b.message);
      const traj = propagate([...b.run.r0], [...b.run.v0], b.run.dt, b.run.nSteps);
      const r = { ...testResult(1, 2), ...traj };
      expect(await runCsv(r).text()).toBe(reference(traj));
    }
  });
  it('is unchanged across chunk boundaries (20,000 rows)', async () => {
    for (const n of [19_999, 20_000, 20_001, 60_000]) {
      const r = testResult(1, n);
      const blob = runCsv(r);
      expect(blob.type).toBe('text/csv');
      expect(await blob.text()).toBe(reference(r));
    }
  });
  it('refuses a released result instead of writing an empty file', () => {
    const r = testResult(1, 10);
    new ResultOwnership().discard(r);
    expect(() => runCsv(r)).toThrow(/released/);
  });
});
