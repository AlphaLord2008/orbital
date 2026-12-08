/**
 * Line vertices of one segment (a revolution of a bound run, otherwise the whole run). A frame
 * only ever draws the current segment (ADR-0005 R4), so its vertices are built when playback or
 * scrubbing enters it: building them for every revolution cost about 28 MB per run at the step
 * budget with some ten thousand revolutions (requirements §6.2, heap at the step cap).
 */
import type { RunResult } from '../sim/protocol';
import { packScenePositions } from './frame';

export interface SegmentPositions {
  readonly si: number;
  /** Vertices in time order (the past line) and reversed (the future line). */
  readonly forward: Float32Array;
  readonly reversed: Float32Array;
}

export function segmentPositions(
  r: Pick<RunResult, 'x' | 'y' | 'segments'>,
  si: number,
): SegmentPositions {
  const s = r.segments[si];
  if (!s) throw new Error(`ORBITAL: the run has no segment ${String(si)}`);
  return {
    si,
    forward: packScenePositions(r.x, r.y, s.indices),
    reversed: packScenePositions(r.x, r.y, Int32Array.from(s.indices).reverse()),
  };
}
