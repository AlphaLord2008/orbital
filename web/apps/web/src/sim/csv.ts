/** Full-precision CSV export of a run (WA-F15). */
import { assertReadable, ownership, type ResultOwnership } from './lifetime';
import type { RunResult } from './protocol';

/**
 * Small chunks keep each task's text short, so the garbage collector reclaims it between tasks:
 * at 20,000 rows a maximum-size export allocated about 400 MB of strings in 50 large pieces.
 * Output is the same for any chunk size (`csv.test.ts`).
 */
const ROWS_PER_CHUNK = 1_000;

/** Hand the main thread back, so input and painting happen between chunks. */
const nextTask = () =>
  new Promise<void>((resolve) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      resolve();
    };
    c.port2.postMessage(0);
  });

/**
 * SI units, shortest round-trip decimals (every float64 recovers exactly). The text is written
 * a chunk at a time, each in its own task, so the page keeps responding (requirements §6.3);
 * the run is held until the last chunk, whatever the screen moves on to meanwhile. Each chunk
 * goes into a Blob as soon as it is made, so the browser can keep it outside the JavaScript heap.
 */
export async function runCsv(
  r: RunResult,
  options: { owner?: ResultOwnership; pause?: () => Promise<void> } = {},
): Promise<Blob> {
  const pause = options.pause ?? nextTask;
  const drop = (options.owner ?? ownership).hold(r); // throws if already released
  try {
    const parts: Blob[] = [new Blob(['t_s,x_m,y_m,vx_m_per_s,vy_m_per_s\n'])];
    const n = r.x.length;
    for (let i = 0; i < n; i += ROWS_PER_CHUNK) {
      await pause();
      assertReadable(r);
      let chunk = '';
      for (let k = i; k < Math.min(n, i + ROWS_PER_CHUNK); k++)
        chunk += `${String(r.t[k])},${String(r.x[k])},${String(r.y[k])},${String(r.vx[k])},${String(r.vy[k])}\n`;
      parts.push(new Blob([chunk]));
    }
    return new Blob(parts, { type: 'text/csv' });
  } finally {
    drop();
  }
}
