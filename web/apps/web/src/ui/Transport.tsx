/**
 * Playback (WA-F6): play/pause, the elapsed T+ clock, a scrubbable timeline with one tick per
 * revolution, rates, and step and revolution skip.
 *
 * WA-6B: the timeline is the altitude strip (Explore capsule, presentation, phone) or the linked
 * figures (Analyze dock). Either way it is one `role="slider"` named "Playback time": arrows step
 * one sample, Page Up/Down 1 % of the run, Home/End the ends; dragging snaps to samples (R1).
 */
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { sampleIndex } from '../sim/display';
import type { RunResult } from '../sim/protocol';
import { RATES, type Rate, revolutionOf } from '../state/clock';
import { useStore } from '../state/store';
import { clock, group } from './format';
import * as I from './icons';
import { altitudes, altitudeScale, envelope, envelopePath, kmLabel } from './strip';

const EXPLORE_RATES: readonly Rate[] = [1, 60, 600];
const rateLabel = (r: Rate) => (r === 'fit' ? 'Fit' : `${r.toLocaleString('en-US')}×`);
/** Elapsed time as T+ hh:mm:ss (days when needed). */
export const hms = (t: number) => clock(t).replace(/\.\d$/, '');

/** Width of an element in CSS px, kept current with a ResizeObserver. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setW(Math.round(el.getBoundingClientRect().width));
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);
  return [ref, w];
}

export function usePlayback() {
  const result = useStore((s) => s.result);
  const t = useStore((s) => s.t);
  const tEnd = result?.tEnd ?? 0;
  const dt = result?.run.dt ?? 1;
  const n = result?.x.length ?? 1;
  const starts = result?.revStarts ?? Int32Array.of(0);
  const bound = result?.exact.classification === 'bound' && result.status === 'completed';
  const k = sampleIndex(Math.min(t, tEnd), dt, n);
  const rev = revolutionOf(starts, k);
  const frac = tEnd > 0 ? Math.min(t / tEnd, 1) : 0;
  return { result, t: Math.min(t, tEnd), tEnd, dt, n, starts, bound, k, rev, frac };
}

export function PlayButton({ large }: { large?: boolean }) {
  const playing = useStore((s) => s.playing);
  const hasResult = useStore((s) => s.result !== null);
  const setPlaying = useStore.getState().setPlaying;
  return (
    <button
      className={`orb-iconbtn orb-iconbtn--play${large ? ' play--lg' : ''}`}
      aria-label={playing ? 'Pause' : 'Play'}
      onClick={() => {
        setPlaying(!playing);
      }}
      disabled={!hasResult}
    >
      {playing ? <I.Pause /> : <I.Play />}
    </button>
  );
}

export function TimeReadout({ short }: { short?: boolean }) {
  const p = usePlayback();
  const sub = p.bound
    ? short
      ? `Rev ${String(p.rev + 1)} of ${String(p.starts.length)}`
      : `Revolution ${String(p.rev + 1)} of ${String(p.starts.length)}`
    : p.result?.status === 'impact'
      ? `of ${hms(p.tEnd)} until impact`
      : `of ${hms(p.tEnd)}`;
  return (
    <div className="tclock">
      <span className="tclock__t">
        <span className="tclock__plus">T+</span> {hms(p.t)}
      </span>
      <span className="tclock__sub">{sub}</span>
    </div>
  );
}

export function RateSeg({ all, cycle }: { all?: boolean; cycle?: boolean }) {
  const rate = useStore((s) => s.rate);
  const setRate = useStore.getState().setRate;
  const rates: readonly Rate[] = all
    ? [...RATES, 'fit']
    : EXPLORE_RATES.includes(rate)
      ? EXPLORE_RATES
      : [...EXPLORE_RATES, rate];
  if (cycle)
    return (
      <button
        className="ratepill num"
        aria-label={`${rateLabel(rate)} rate, change`}
        onClick={() => {
          const i = rates.indexOf(rate);
          setRate(rates[(i + 1) % rates.length] ?? 600);
        }}
      >
        {rateLabel(rate)}
      </button>
    );
  return (
    <div className={`rates${all ? ' rates--all' : ''}`} role="group" aria-label="Playback rate">
      {rates.map((r) => (
        <button
          key={String(r)}
          className="rates__item num"
          aria-pressed={rate === r}
          onClick={() => {
            setRate(r);
          }}
        >
          {rateLabel(r)}
        </button>
      ))}
    </div>
  );
}

export function StepButtons({ samples }: { samples?: boolean }) {
  const p = usePlayback();
  const seek = useStore.getState().seek;
  const stepTo = (kk: number) => {
    seek(Math.min(Math.max(kk, 0), p.n - 1) * p.dt);
  };
  return (
    <>
      <button
        className="orb-iconbtn step"
        aria-label="Previous revolution"
        disabled={!p.bound}
        onClick={() => {
          stepTo(p.starts[Math.max(0, p.rev - (p.k === p.starts[p.rev] ? 1 : 0))] ?? 0);
        }}
      >
        <I.RevBack />
      </button>
      {samples ? (
        <button
          className="orb-iconbtn step"
          aria-label="Previous sample"
          onClick={() => {
            stepTo(p.k - 1);
          }}
        >
          <I.StepBack />
        </button>
      ) : null}
      <PlayButton large />
      {samples ? (
        <button
          className="orb-iconbtn step"
          aria-label="Next sample"
          onClick={() => {
            stepTo(p.k + 1);
          }}
        >
          <I.StepFwd />
        </button>
      ) : null}
      <button
        className="orb-iconbtn step"
        aria-label="Next revolution"
        disabled={!p.bound}
        onClick={() => {
          stepTo(p.starts[p.rev + 1] ?? p.n - 1);
        }}
      >
        <I.RevFwd />
      </button>
    </>
  );
}

/** The scrubbable timeline: one slider whatever it draws (strip or figures). */
export function Scrubber(props: {
  className: string;
  describedBy?: string;
  /** Horizontal inset of the time axis inside the element [px], left and right. */
  inset?: readonly [number, number];
  children: ReactNode;
}) {
  const p = usePlayback();
  const seek = useStore.getState().seek;
  const el = useRef<HTMLDivElement>(null);
  const [l, r] = props.inset ?? [0, 0];
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const b = el.current?.getBoundingClientRect();
    if (!b || !p.result) return;
    const u = Math.min(Math.max((e.clientX - b.left - l) / (b.width - l - r), 0), 1);
    seek(sampleIndex(u * p.tEnd, p.dt, p.n) * p.dt); // scrubbing snaps to computed samples (R1)
  };
  const stepTo = (kk: number) => {
    seek(Math.min(Math.max(kk, 0), p.n - 1) * p.dt);
  };
  const onKey = (e: KeyboardEvent) => {
    const big = Math.max(1, Math.round(p.n / 100));
    const map: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      PageDown: -big,
      PageUp: big,
    };
    if (e.key in map) {
      e.preventDefault();
      stepTo(p.k + (map[e.key] ?? 0));
    } else if (e.key === 'Home') {
      e.preventDefault();
      stepTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      stepTo(p.n - 1);
    }
  };
  return (
    <div
      ref={el}
      className={`scrub ${props.className}`}
      role="slider"
      tabIndex={0}
      aria-label="Playback time"
      aria-valuemin={0}
      aria-valuemax={p.tEnd}
      aria-valuenow={p.t}
      aria-valuetext={`${clock(p.t)}, sample ${String(p.k)}`}
      aria-describedby={props.describedBy}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        fromPointer(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e);
      }}
    >
      {props.children}
    </div>
  );
}

/** Altitude of every sample for the run on screen, computed once per run. */
export function useAltitudes(r: RunResult | null) {
  return useMemo(() => {
    if (!r) return null;
    const a = altitudes(r);
    let min = Infinity;
    let max = -Infinity;
    for (const v of a) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { a, min, max, scale: altitudeScale(min, max) };
  }, [r]);
}

/**
 * The altitude strip: computed altitude over the whole run (past bright, future dimmed),
 * revolution ticks, the playhead, and the printed scale. The scale has a floor (strip.ts), so a
 * few-km wobble stays a few km tall.
 */
function AltitudeStrip({ height, descId }: { height: number; descId: string }) {
  const p = usePlayback();
  const alts = useAltitudes(p.result);
  const [ref, w] = useWidth<HTMLDivElement>();
  const cols = Math.max(1, Math.floor(w / 2));
  const env = useMemo(() => (alts ? envelope(alts.a, cols) : null), [alts, cols]);
  const pad = 3; // keep 2 px strokes inside the frame
  const h = height - 2 * pad;
  const jNow = Math.min(cols - 1, Math.floor(p.frac * cols));
  const ticks = p.bound ? [...p.starts].slice(1).map((s) => ((s * p.dt) / p.tEnd) * w) : [];
  const s = alts?.scale;
  // Paths change only when the playhead enters another 2 px column, not every frame.
  const paths = useMemo(
    () =>
      env && s
        ? {
            future: envelopePath(env, s, w, h, jNow, cols),
            past: envelopePath(env, s, w, h, 0, jNow + 1),
          }
        : null,
    [env, s, w, h, jNow, cols],
  );
  return (
    <>
      <div className="strip__scale" aria-hidden="true">
        <span>{s ? kmLabel(s.hi) : ''}</span>
        <span>{s ? `${kmLabel(s.lo)} km` : ''}</span>
      </div>
      <div ref={ref} className="strip__plot">
        {w > 0 && env && s ? (
          <svg width={w} height={height} aria-hidden="true">
            {ticks.map((x, i) => (
              <line key={i} className="strip__tick" x1={x} x2={x} y1={0} y2={height} />
            ))}
            <g transform={`translate(0 ${String(pad)})`}>
              <path className="strip__future" d={paths?.future} />
              <path className="strip__past" d={paths?.past} />
            </g>
            <line className="strip__head" x1={p.frac * w} x2={p.frac * w} y1={0} y2={height} />
          </svg>
        ) : null}
        <span className="strip__knob" style={{ left: `${(100 * p.frac).toFixed(3)}%` }} />
      </div>
      <span id={descId} className="visually-hidden">
        {alts && s
          ? `Timeline: computed altitude from ${kmLabel(alts.min)} to ${kmLabel(alts.max)} km, drawn on a ${kmLabel(s.lo)} to ${kmLabel(s.hi)} km scale${p.bound ? `, one tick per revolution` : ''}.`
          : 'Timeline.'}
      </span>
    </>
  );
}

/**
 * The floating playback capsule (Explore, presentation) and the phone sheet's playback row.
 */
export function Capsule({ variant }: { variant: 'explore' | 'present' | 'phone' }) {
  const descId = useId();
  if (variant === 'phone')
    return (
      <div className="capsule capsule--phone" role="group" aria-label="Playback">
        <PlayButton large />
        <TimeReadout short />
        <Scrubber className="strip strip--phone" describedBy={descId} inset={[STRIP_GUTTER, 0]}>
          <AltitudeStrip height={40} descId={descId} />
        </Scrubber>
      </div>
    );
  return (
    <div className={`capsule capsule--${variant}`} role="group" aria-label="Playback">
      <PlayButton large />
      <TimeReadout />
      <Scrubber className="strip" describedBy={descId} inset={[STRIP_GUTTER, 0]}>
        <AltitudeStrip height={variant === 'present' ? 44 : 40} descId={descId} />
      </Scrubber>
      <RateSeg />
    </div>
  );
}
/** Width of the strip's scale labels [px] (CSS .strip grid column). */
export const STRIP_GUTTER = 56;

export function sampleLabel(k: number, n: number): string {
  return `sample ${group(k)} / ${group(n - 1)}`;
}
