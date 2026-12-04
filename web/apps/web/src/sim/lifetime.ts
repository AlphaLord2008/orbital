/**
 * Who may read a run result's sample buffers, and when they are freed (requirements §6.2: heap
 * at the step cap, array buffers included). One run at the step budget holds about 52 MB; left to
 * the garbage collector, several dead ones pile up.
 *
 * A result is readable while anyone owns it:
 *  - **cache**: the client's result cache;
 *  - **delivery**: handed to the UI and not yet superseded by a newer result that the UI has
 *    shown (React reports this once a commit with the newer result is done);
 *  - **hold**: an explicit reader that switches results on its own schedule (the 3D scene, on
 *    its next animation frame).
 * When the last owner lets go, the buffers are detached at once. A detached array reads as empty
 * without complaint, so the entry points that read a run (sample readouts, scene geometry and
 * frames, altitude envelope, CSV) call `assertReadable` first and fail loudly. The ownership
 * rules, not that check, are what keep every other reader safe.
 */
import type { RunResult } from './protocol';

const released = new WeakSet<RunResult>();

/** The buffers that grow with the run, each owned by this result alone. */
export function resultBuffers(r: RunResult): ArrayBufferLike[] {
  return [
    r.t,
    r.x,
    r.y,
    r.vx,
    r.vy,
    r.exactPath,
    r.diag.eMaxSoFar,
    r.diag.hMaxSoFar,
    r.diag.rMaxSoFar,
    ...r.segments.map((s) => s.indices),
  ].map((a) => a.buffer);
}

/** Free a buffer now. Where `transfer` is missing, the garbage collector frees it later. */
export function freeBuffer(b: ArrayBufferLike): void {
  (b as ArrayBufferLike & { transfer?: (n: number) => unknown }).transfer?.(0);
}

export function isReleased(r: RunResult): boolean {
  return released.has(r);
}

export function assertReadable(r: RunResult): void {
  if (released.has(r)) throw new Error('ORBITAL: a run result was read after it was released');
}

export class ResultOwnership {
  private readonly cached = new Set<RunResult>();
  /** Results handed to the UI, oldest first, back to the last one it reported as shown. */
  private delivered: RunResult[] = [];
  private readonly holds = new Map<RunResult, number>();

  cache(r: RunResult): void {
    assertReadable(r);
    this.cached.add(r);
  }

  uncache(r: RunResult): void {
    if (this.cached.delete(r)) this.sweep(r);
  }

  deliver(r: RunResult): void {
    assertReadable(r);
    if (this.delivered.at(-1) !== r) this.delivered.push(r); // a repeat changes nothing
  }

  /** The UI has committed `r`: everything delivered before it has left the screen. */
  shown(r: RunResult): void {
    const i = this.delivered.lastIndexOf(r);
    if (i <= 0) return;
    const gone = this.delivered.splice(0, i);
    for (const g of gone) this.sweep(g);
  }

  /** Keep `r` readable until the returned function is called. */
  hold(r: RunResult): () => void {
    assertReadable(r);
    this.holds.set(r, (this.holds.get(r) ?? 0) + 1);
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      const left = (this.holds.get(r) ?? 1) - 1;
      if (left > 0) this.holds.set(r, left);
      else {
        this.holds.delete(r);
        this.sweep(r);
      }
    };
  }

  /** A result nobody took (it arrived after being superseded). */
  discard(r: RunResult): void {
    this.sweep(r);
  }

  private sweep(r: RunResult): void {
    if (released.has(r) || this.cached.has(r) || this.holds.has(r) || this.delivered.includes(r))
      return;
    released.add(r);
    for (const b of resultBuffers(r)) freeBuffer(b);
  }
}

/** The application's one owner of run results. */
export const ownership = new ResultOwnership();
