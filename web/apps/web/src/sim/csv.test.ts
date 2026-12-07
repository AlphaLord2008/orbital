import { propagate } from '@orbital/engine';
import { describe, expect, it } from 'vitest';
import { runCsv } from './csv';
import { isReleased, ResultOwnership } from './lifetime';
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
      const expected = reference(traj); // before: the export may be the last owner
      expect(await (await runCsv(r)).text()).toBe(expected);
    }
  });
  it('is unchanged across chunk boundaries (20,000 rows)', async () => {
    for (const n of [19_999, 20_000, 20_001, 60_000]) {
      const r = testResult(1, n);
      const expected = reference(r);
      const blob = await runCsv(r);
      expect(blob.type).toBe('text/csv');
      expect(await blob.text()).toBe(expected);
    }
  });
  it('refuses a released result instead of writing an empty file', async () => {
    const r = testResult(1, 10);
    new ResultOwnership().discard(r);
    await expect(runCsv(r)).rejects.toThrow(/released/);
  });
});

describe('CSV export leaves the page responsive', () => {
  it('hands the main thread back before every chunk of 20,000 rows', async () => {
    for (const [n, chunks] of [
      [1, 1],
      [20_000, 1],
      [20_001, 2],
      [100_000, 5],
    ] as const) {
      let pauses = 0;
      await runCsv(testResult(1, n), {
        pause: () => {
          pauses++;
          return Promise.resolve();
        },
      });
      expect(pauses).toBe(chunks);
    }
  });
  it('keeps its run readable if the screen and the cache let go while it is writing', async () => {
    const own = new ResultOwnership();
    const a = testResult(1, 50_000);
    const b = testResult(2, 8);
    own.deliver(a);
    own.cache(a);
    own.shown(a);
    const expected = reference(a);
    let first = true;
    const blob = await runCsv(a, {
      owner: own,
      pause: () => {
        if (first) {
          first = false;
          own.deliver(b); // a new run arrives and is shown, and a is evicted, mid-export
          own.shown(b);
          own.uncache(a);
          expect(isReleased(a)).toBe(false);
        }
        return Promise.resolve();
      },
    });
    expect(await blob.text()).toBe(expected);
    expect(isReleased(a)).toBe(true); // and lets go when done
  });
  it('lets go when writing fails', async () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    own.deliver(a);
    await expect(
      runCsv(a, { owner: own, pause: () => Promise.reject(new Error('stopped')) }),
    ).rejects.toThrow('stopped');
    own.deliver(testResult(2, 8));
    own.shown(testResult(3, 8)); // unknown: changes nothing
    expect(isReleased(a)).toBe(false);
    const b = testResult(4, 8);
    own.deliver(b);
    own.shown(b);
    expect(isReleased(a)).toBe(true);
  });
});
