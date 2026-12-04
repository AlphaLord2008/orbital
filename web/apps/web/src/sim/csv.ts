/** Full-precision CSV export of a run (WA-F15). */
import { assertReadable } from './lifetime';
import type { RunResult } from './protocol';

const ROWS_PER_CHUNK = 20_000;

/**
 * SI units, shortest round-trip decimals (every float64 recovers exactly). Each chunk of text
 * goes into a Blob as soon as it is made, so the browser can keep it outside the JavaScript heap
 * instead of the whole file piling up there (about 350 MB at the step budget).
 */
export function runCsv(r: RunResult): Blob {
  assertReadable(r);
  const parts: Blob[] = [new Blob(['t_s,x_m,y_m,vx_m_per_s,vy_m_per_s\n'])];
  const n = r.x.length;
  for (let i = 0; i < n; i += ROWS_PER_CHUNK) {
    let chunk = '';
    for (let k = i; k < Math.min(n, i + ROWS_PER_CHUNK); k++)
      chunk += `${String(r.t[k])},${String(r.x[k])},${String(r.y[k])},${String(r.vx[k])},${String(r.vy[k])}\n`;
    parts.push(new Blob([chunk]));
  }
  return new Blob(parts, { type: 'text/csv' });
}
