/**
 * Linked figures for the Analyze dock (WA-6B, from Concept C): Fig. 2 computed altitude with the
 * exact apsides, and Fig. 3 energy drift with its registered limit. Both share one time axis and
 * one playhead, and together they are the dock's "Playback time" slider.
 *
 * Fig. 2 uses the altitude strip's floored scale (strip.ts), so numerical wobble is drawn at its
 * true size. Fig. 3 follows the DriftPlot conventions: the running maximum (line, ending at the
 * dot) and the per-sample range (band), drawn only for the part of the run already played.
 * Drift is self-consistency, not accuracy. Drawn in CSS px (no stretched SVG), so text stays true.
 */
import { R_EARTH } from '@orbital/engine';
import { useId, useMemo } from 'react';
import type { Evidence } from '../evidence/tiers';
import { sci } from '../evidence/tiers';
import { bucketOf } from '../sim/diagnostics';
import { niceCeil, runningMaxPoints, tick } from './DriftPlot';
import { group } from './format';
import { Scrubber, useAltitudes, usePlayback, useWidth } from './Transport';
import { envelope, envelopePath, kmLabel, timeTicks } from './strip';

/** Left gutter (y labels) and right margin of both figures [px]. */
const GL = 78;
const GR = 20;
const F2 = { top: 26, h: 70 };
const F3 = { top: F2.top + F2.h + 34, h: 46 };
const AXIS = F3.top + F3.h + 6;
export const FIGURES_HEIGHT = AXIS + 16;

export function Figures({ ev }: { ev: Evidence }) {
  const p = usePlayback();
  const r = p.result;
  const alts = useAltitudes(r);
  const [ref, W] = useWidth<HTMLDivElement>();
  const descId = useId();
  const w = Math.max(1, W - GL - GR);
  const cols = Math.max(1, Math.floor(w / 2));
  const env = useMemo(() => (alts ? envelope(alts.a, cols) : null), [alts, cols]);
  if (!r || !alts || !env)
    return (
      <Scrubber className="figs" inset={[GL, GR]}>
        <div ref={ref} className="figs__frame">
          <p className="orb-caption">Computing the first orbit…</p>
        </div>
      </Scrubber>
    );
  const s = alts.scale;
  const ex = r.exact;
  const X = (t: number) => GL + (t / p.tEnd) * w;
  const xNow = GL + p.frac * w;
  const jNow = Math.min(cols - 1, Math.floor(p.frac * cols));
  const Y2 = (v: number) => F2.top + F2.h - ((v - s.lo) / (s.hi - s.lo)) * F2.h;

  // Exact references (closed form), cyan: apsides of a bound orbit, periapsis of an escape.
  const refs: { v: number; label: string }[] = [];
  if (ex.available) {
    const peri = (ex.periapsisRadius - R_EARTH) / 1000;
    const apo = ex.apoapsisRadius === null ? null : (ex.apoapsisRadius - R_EARTH) / 1000;
    if (ex.e < 1e-9) refs.push({ v: peri, label: 'exact altitude' });
    else {
      if (peri >= s.lo) refs.push({ v: peri, label: 'periapsis' });
      if (apo !== null && apo <= s.hi) refs.push({ v: apo, label: 'apoapsis' });
    }
  }

  // Fig. 3: energy drift.
  const d = r.diag;
  const B = d.eMax.length;
  const kb = bucketOf(p.k, p.n, B);
  let runMax = 0;
  for (let b = 0; b < B; b++) runMax = Math.max(runMax, d.eMax[b] as number);
  const limit = ev.gates.energy;
  const showLimit = limit !== null && limit <= 4 * runMax;
  const top = niceCeil(Math.max(runMax, showLimit ? limit : 0) * 1.05 || 1);
  const Y3 = (v: number) => F3.top + F3.h - (Math.min(v, top) / top) * F3.h;
  const xB = (b: number) => GL + ((b + 0.5) / B) * w;
  const up: string[] = [];
  const lo: string[] = [];
  for (let b = 0; b < kb; b++) {
    up.push(`${xB(b).toFixed(1)},${Y3(d.eMax[b] as number).toFixed(1)}`);
    lo.push(`${xB(b).toFixed(1)},${Y3(d.eMin[b] as number).toFixed(1)}`);
  }
  const band = up.length ? [...up, ...lo.reverse()].join(' ') : '';
  const current = d.eMaxSoFar[p.k] as number;
  const rm = runningMaxPoints(d.eMax, kb, current);
  let path = `M${String(GL)},${Y3(0).toFixed(1)}`;
  for (const pt of rm) {
    const x = pt.b === kb ? xNow : xB(pt.b);
    path += ` H${x.toFixed(1)} V${Y3(pt.v).toFixed(1)}`;
  }
  const dotY = Y3(rm.at(-1)?.v ?? current);
  const eName = d.energyScale === 'eps0' ? 'Energy drift |Δε/ε₀|' : 'Energy drift |Δε|/(μ/r₀)';

  // Shared time axis.
  const tt = timeTicks(p.tEnd);
  const unitS = { s: 1, min: 60, h: 3600, d: 86_400 }[tt.unit];
  const times: number[] = [];
  for (let t = 0; t <= p.tEnd + 1e-9 && times.length < 40; t += tt.every) times.push(t);
  const revs = p.bound ? [...p.starts].slice(1) : [];

  return (
    <Scrubber className="figs" describedBy={descId} inset={[GL, GR]}>
      <div ref={ref} className="figs__frame">
        {W > 0 ? (
          <svg width={W} height={FIGURES_HEIGHT} aria-hidden="true">
            {/* Fig. 2 */}
            <text className="fig__title" x={GL} y={14}>
              <tspan className="fig__no">Fig. 2</tspan> Altitude, km · computed samples
              {refs.length ? (
                <>
                  {' · '}
                  <tspan className="fig__exact">exact {ex.e < 1e-9 ? 'radius' : 'apsides'}</tspan>
                </>
              ) : null}
            </text>
            <rect className="fig__frame" x={GL} y={F2.top} width={w} height={F2.h} />
            {revs.map((k0, i) => (
              <g key={k0}>
                <line
                  className="fig__rev"
                  x1={X(k0 * p.dt)}
                  x2={X(k0 * p.dt)}
                  y1={F2.top}
                  y2={F3.top + F3.h}
                />
                {revs.length <= 8 ? (
                  <text className="fig__revlabel" x={X(k0 * p.dt) + 4} y={F2.top + 11}>
                    rev {i + 2}
                  </text>
                ) : null}
              </g>
            ))}
            {[s.hi, (s.hi + s.lo) / 2, s.lo].map((v) => (
              <g key={v}>
                <line className="fig__grid" x1={GL} x2={GL + w} y1={Y2(v)} y2={Y2(v)} />
                <text className="fig__ylabel" x={GL - 8} y={Y2(v) + 4}>
                  {kmLabel(v)}
                </text>
              </g>
            ))}
            {refs.map((q) => (
              <line
                key={q.label}
                className="fig__ref"
                x1={GL}
                x2={GL + w}
                y1={Y2(q.v)}
                y2={Y2(q.v)}
              />
            ))}
            <g>
              <path
                className="fig__future"
                d={envelopePath(env, s, w, F2.h, jNow, cols)}
                transform={`translate(${String(GL)} ${String(F2.top)})`}
              />
              <path
                className="fig__past"
                d={envelopePath(env, s, w, F2.h, 0, jNow + 1)}
                transform={`translate(${String(GL)} ${String(F2.top)})`}
              />
            </g>

            {refs.map((q, i) => {
              const y = Y2(q.v);
              // Above the line, unless that would leave the frame or meet the other label.
              const above =
                y - 5 > F2.top + 10 && !(i > 0 && Math.abs(Y2(refs[0]?.v ?? 0) - y) < 16);
              return (
                <text
                  key={q.label}
                  className="fig__reflabel"
                  x={GL + w - 4}
                  y={above ? y - 5 : y + 14}
                >
                  {q.label} {kmLabel(q.v)} km
                </text>
              );
            })}

            {/* Fig. 3 */}
            <text className="fig__title" x={GL} y={F3.top - 10}>
              <tspan className="fig__no">Fig. 3</tspan> {eName} · self-consistency, not accuracy
            </text>
            <rect className="fig__frame" x={GL} y={F3.top} width={w} height={F3.h} />
            <text className="fig__ylabel" x={GL - 8} y={F3.top + 9}>
              {tick(top)}
            </text>
            <text className="fig__ylabel" x={GL - 8} y={F3.top + F3.h + 4}>
              0
            </text>
            {showLimit ? (
              <g>
                <line className="fig__limit" x1={GL} x2={GL + w} y1={Y3(limit)} y2={Y3(limit)} />
                <text className="fig__limitlabel" x={GL + w - 4} y={Y3(limit) - 5}>
                  {ev.id} limit {sci(limit, 2)}
                </text>
              </g>
            ) : null}
            {band ? <polygon className="fig__band" points={band} /> : null}
            <path className="fig__max" d={path} />
            <circle className="fig__dot" cx={xNow} cy={dotY} r={3.5} />

            {/* Shared time axis and playhead */}
            {times.map((t) => (
              <g key={t}>
                <line className="fig__xtick" x1={X(t)} x2={X(t)} y1={AXIS - 6} y2={AXIS - 2} />
                <text className="fig__xlabel" x={X(t)} y={AXIS + 10}>
                  {`${String(Number((t / unitS).toFixed(2)))} ${tt.unit}`}
                </text>
              </g>
            ))}
            <line className="fig__head" x1={xNow} x2={xNow} y1={F2.top - 4} y2={AXIS - 2} />
          </svg>
        ) : null}
        <span
          className="figs__knob"
          style={{ left: `${(GL + p.frac * w).toFixed(1)}px`, top: `${String(AXIS - 2)}px` }}
        />
      </div>
      <span id={descId} className="visually-hidden">
        {`Fig. 2: computed altitude from ${kmLabel(alts.min)} to ${kmLabel(alts.max)} km on a ${kmLabel(s.lo)} to ${kmLabel(s.hi)} km scale`}
        {refs.length
          ? `; exact ${refs.map((q) => `${q.label} ${group(q.v, 3)} km`).join(', ')}`
          : ''}
        {`. Fig. 3: ${eName}, self-consistency, running maximum ${sci(current)} up to sample ${String(p.k)}, scale 0 to ${tick(top)}`}
        {showLimit ? `; ${String(ev.id)} limit ${sci(limit)}` : ''}.
      </span>
    </Scrubber>
  );
}
