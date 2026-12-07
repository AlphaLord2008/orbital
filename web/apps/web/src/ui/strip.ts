/**
 * Geometry for the altitude strip (Explore capsule) and Fig. 2 (Analyze dock). Pure.
 *
 * WA-6B requirement 6: the vertical scale must not exaggerate small numerical changes. An
 * autoscaled axis would stretch V0's few-km radius wobble to the full strip height and make a
 * circular orbit look like a wave. The scale therefore spans at least `MIN_SPAN_KM` (or 10 % of
 * the largest altitude, whichever is larger), on round 1/2/5 bounds, and its bounds are printed
 * beside the strip and in its accessible description.
 */
import { R_EARTH } from '@orbital/engine';
import { assertReadable } from '../sim/lifetime';
import type { RunResult } from '../sim/protocol';

export const MIN_SPAN_KM = 1000;

/** The smallest 1, 2 or 5 × 10ⁿ at or above x (x > 0). */
export function niceStep(x: number): number {
  const p = 10 ** Math.floor(Math.log10(x));
  for (const m of [1, 2, 5, 10]) if (m * p >= x * (1 - 1e-12)) return m * p;
  return 10 * p;
}

export interface AltScale {
  lo: number;
  hi: number;
  /** Tick spacing: lo, lo + step, …, hi. */
  step: number;
}

/**
 * Round bounds around [min, max] km with a floor on the span. Never below 0 unless the data go
 * further below the surface than 2 % of the span (an impact run stops at the first sample at or
 * just under the surface; that sub-pixel undershoot is clipped at the 0 km baseline).
 */
export function altitudeScale(minKm: number, maxKm: number): AltScale {
  const floor = Math.max(MIN_SPAN_KM, 0.1 * Math.max(Math.abs(maxKm), Math.abs(minKm)));
  const span = Math.max(maxKm - minKm, floor);
  const mid = (minKm + maxKm) / 2;
  const step = niceStep(span / 4);
  let lo = Math.floor((mid - span / 2) / step) * step;
  if (lo < 0 && minKm >= -0.02 * span) lo = 0;
  const hi = Math.ceil(Math.max(mid + span / 2, lo + span, maxKm) / step) * step;
  return { lo, hi, step };
}

/** Altitude [km] of computed sample k. */
export function altitudeAt(r: Pick<RunResult, 'x' | 'y'>, k: number): number {
  return (Math.hypot(r.x[k] as number, r.y[k] as number) - R_EARTH) / 1000;
}

function envelopeOf(
  n: number,
  at: (k: number) => number,
  cols: number,
): { min: Float64Array; max: Float64Array } {
  const c = Math.max(1, Math.min(cols, n));
  const min = new Float64Array(c).fill(Infinity);
  const max = new Float64Array(c).fill(-Infinity);
  for (let k = 0; k < n; k++) {
    const j = Math.min(c - 1, Math.floor((k * c) / n));
    const x = at(k);
    if (x < (min[j] as number)) min[j] = x;
    if (x > (max[j] as number)) max[j] = x;
  }
  return { min, max };
}

/**
 * Min and max of the samples in each of `cols` equal slices of the run. Drawing the envelope
 * (not a decimated line) keeps every extreme visible: a wobble faster than a pixel becomes a band
 * of its true height, never an alias of a different shape.
 */
export function envelope(v: Float64Array, cols: number): { min: Float64Array; max: Float64Array } {
  return envelopeOf(v.length, (k) => v[k] as number, cols);
}

/** The envelope of the run's altitude [km], read from the samples without an array of its own. */
export function altitudeEnvelope(
  r: RunResult,
  cols: number,
): { min: Float64Array; max: Float64Array } {
  assertReadable(r);
  return envelopeOf(r.x.length, (k) => altitudeAt(r, k), cols);
}

/**
 * SVG path through the envelope from column `from` to `to` (exclusive), x in [0, w], y from the
 * scale into [0, h]. Each column contributes its min and max, so the path covers the band.
 */
export function envelopePath(
  env: { min: Float64Array; max: Float64Array },
  s: AltScale,
  w: number,
  h: number,
  from = 0,
  to = env.min.length,
): string {
  const c = env.min.length;
  const Y = (v: number) => h - ((v - s.lo) / (s.hi - s.lo)) * h;
  let d = '';
  for (let j = Math.max(0, from); j < Math.min(to, c); j++) {
    const x = ((j + 0.5) / c) * w;
    const a = Y(env.min[j] as number);
    const b = Y(env.max[j] as number);
    // Alternate the order so consecutive columns join without long diagonal strokes.
    const [y0, y1] = j % 2 ? [a, b] : [b, a];
    d += `${d ? 'L' : 'M'}${x.toFixed(1)},${y0.toFixed(1)}`;
    if (Math.abs(y1 - y0) > 0.05) d += `L${x.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

/** Axis label for an altitude in km: thin-space groups, no decimals above 10 km. */
export function kmLabel(v: number): string {
  const r = Math.abs(v) >= 10 ? Math.round(v) : Number(v.toFixed(1));
  const s = String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${r < 0 ? '−' : ''}${s}`;
}

/** Round time ticks for a run of `tEnd` seconds: spacing and unit. */
export function timeTicks(tEnd: number): { every: number; unit: 's' | 'min' | 'h' | 'd' } {
  const unit = tEnd >= 3 * 86_400 ? 'd' : tEnd >= 3 * 3600 ? 'h' : tEnd >= 180 ? 'min' : 's';
  const u = { s: 1, min: 60, h: 3600, d: 86_400 }[unit];
  return { every: niceStep(tEnd / u / 6) * u, unit };
}
