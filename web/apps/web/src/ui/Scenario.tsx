/**
 * The scenario as one editable sentence (WA-6B, from Concept C), the preset pills, and the
 * contextual scenario chip with its popover (Concept B). Every input is the same validated Field
 * as before (WA-E1, WA-E2): typing commits on Enter or blur, invalid values are reported and never
 * clamped, and the sliders are native range inputs.
 */
import { useEffect, useId, useRef } from 'react';
import { buildRun, PRESETS, type PresetId, type Scenario } from '../sim/scenario';
import { useStore } from '../state/store';
import { Field } from './Field';
import { formatK, group } from './format';
import * as I from './icons';

const K_MARKS = [
  { value: 1, label: 'circular' },
  { value: Math.SQRT2, label: 'escape' },
] as const;

/** Short pill names; the preset's full label is its accessible description. */
const PILL: Readonly<Record<PresetId, string>> = {
  V0: 'ISS',
  P1: 'GEO',
  E1: 'Ellipse',
  X1: 'Escape',
  I1: 'Impact',
  P2: 'Coarse step',
};

function withK(s: Scenario, k: number): Scenario {
  // An unbound trajectory has no period: keep the run length as a time.
  const d = s.duration;
  return {
    ...s,
    k,
    duration: k >= Math.SQRT2 && d.kind === 'orbits' ? { kind: 'seconds', s: 86_400 } : d,
  };
}

/** "A spacecraft at [h] km moves at [k]× circular speed[, integrated every [Δt] s for [d]]." */
export function ScenarioSentence({ full, touch }: { full: boolean; touch?: boolean }) {
  const scenario = useStore((s) => s.scenario);
  const result = useStore((s) => s.result);
  const resultScenario = useStore((s) => s.resultScenario);
  const fieldError = useStore((s) => s.fieldError);
  const setScenario = useStore.getState().setScenario;
  const msgId = useId();
  const d = scenario.duration;
  const b = buildRun(scenario);
  const period = result && resultScenario === scenario ? result.exact.period : null;
  const help = full
    ? b.ok
      ? `${group(b.run.nSteps)} steps${period ? ` · ${group(period / scenario.dtS)} per revolution` : ''}${
          d.kind === 'seconds'
            ? ` · ${(d.s / 3600).toFixed(2)} h; an unbound path has no period, so its length is a time`
            : ''
        }`
      : b.message
    : null;
  const mine =
    fieldError &&
    (full || fieldError.field === 'altitude' || fieldError.field === 'k') &&
    fieldError.message;
  const field = (
    f: 'altitude' | 'k' | 'dt' | 'orbits' | 'seconds',
    value: number,
    commit: (v: number) => void,
    format?: (v: number) => string,
  ) => (
    <Field
      field={f}
      parts="input"
      touch={touch}
      value={value}
      describedBy={msgId}
      {...(format ? { format } : {})}
      onCommit={commit}
    />
  );
  return (
    <div className={`sent${touch ? ' sent--touch' : ''}`}>
      <p className="sent__text">
        A spacecraft at{' '}
        {field('altitude', scenario.altitudeM / 1000, (v) => {
          setScenario({ ...scenario, altitudeM: v * 1000 });
        })}{' '}
        moves at{' '}
        {field(
          'k',
          scenario.k,
          (v) => {
            setScenario(withK(scenario, v));
          },
          formatK,
        )}{' '}
        circular speed
        {full ? (
          <>
            , integrated every{' '}
            {field('dt', scenario.dtS, (v) => {
              setScenario({ ...scenario, dtS: v });
            })}{' '}
            for{' '}
            {field(
              d.kind === 'orbits' ? 'orbits' : 'seconds',
              d.kind === 'orbits' ? d.n : d.s,
              (v) => {
                setScenario({
                  ...scenario,
                  duration:
                    d.kind === 'orbits' ? { kind: 'orbits', n: v } : { kind: 'seconds', s: v },
                });
              },
              (v) => (d.kind === 'orbits' ? String(v) : v.toFixed(0)),
            )}
          </>
        ) : null}
        .
      </p>
      {mine ? (
        <p className="sent__msg sent__msg--error" id={msgId} role="alert">
          {fieldError.label}: {fieldError.message}
        </p>
      ) : help ? (
        <p className="sent__msg" id={msgId}>
          {help}
        </p>
      ) : (
        <span id={msgId} hidden />
      )}
    </div>
  );
}

/** The two essential sliders under the sentence: altitude (log) and speed factor. */
export function ScenarioSliders({ touch }: { touch?: boolean }) {
  const scenario = useStore((s) => s.scenario);
  const setScenario = useStore.getState().setScenario;
  return (
    <div className="sent-sliders">
      <Field
        field="altitude"
        parts="slider"
        touch={touch}
        value={scenario.altitudeM / 1000}
        ends={['100 km', '100 000 km']}
        onCommit={(v) => {
          setScenario({ ...scenario, altitudeM: v * 1000 });
        }}
      />
      <Field
        field="k"
        parts="slider"
        touch={touch}
        value={scenario.k}
        format={formatK}
        marks={K_MARKS}
        ends={['0.5×', '1.6×']}
        onCommit={(v) => {
          setScenario(withK(scenario, v));
        }}
      />
    </div>
  );
}

export function PresetPills({ touch }: { touch?: boolean }) {
  const presetId = useStore((s) => s.presetId);
  const loadPreset = useStore.getState().loadPreset;
  return (
    <div className={`pills${touch ? ' pills--touch' : ''}`} role="group" aria-label="Presets">
      {(Object.keys(PRESETS) as PresetId[]).map((id) => (
        <button
          key={id}
          className="pill"
          aria-pressed={presetId === id}
          aria-label={`${id} ${PRESETS[id].label}`}
          onClick={() => {
            loadPreset(id);
          }}
        >
          <span className="pill__id">{id}</span> {PILL[id]}
        </button>
      ))}
    </div>
  );
}

/** "V0 · ISS · 400 km" for the chip; "Custom scenario" with the inputs once edited. */
export function useScenarioName(): { id: string | null; name: string } {
  const presetId = useStore((s) => s.presetId);
  const sc = useStore((s) => s.scenario);
  if (presetId) return { id: presetId, name: PRESETS[presetId].label };
  return {
    id: null,
    name: `Custom scenario · ${group(sc.altitudeM / 1000, sc.altitudeM % 1000 ? 1 : 0)} km · k ${formatK(sc.k)}`,
  };
}

/**
 * Desktop: the chip at the scene's top-left opens a non-modal popover with the sentence, sliders
 * and presets. Esc or a click outside closes it and returns focus to the chip.
 */
export function ScenarioChip({ onAnalyze }: { onAnalyze: () => void }) {
  const open = useStore((s) => s.sheet === 'controls');
  const setSheet = useStore.getState().setSheet;
  const { id, name } = useScenarioName();
  const chip = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLElement>(null);
  const popId = useId();
  useEffect(() => {
    if (!open) return;
    pop.current?.querySelector<HTMLInputElement>('input')?.focus();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || chip.current?.contains(t)) return;
      setSheet('none');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || useStore.getState().dialog !== 'none') return;
      setSheet('none');
      chip.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setSheet]);
  return (
    <div className="hud-chip hud-layer" id="controls">
      <button
        ref={chip}
        className="chip"
        aria-expanded={open}
        aria-controls={popId}
        onClick={() => {
          setSheet(open ? 'none' : 'controls');
        }}
      >
        {id ? <span className="chip__id">{id}</span> : null}
        <span className="chip__name">{name}</span>
        <span className="chip__action">
          <I.Sliders />
          Scenario
        </span>
      </button>
      {open ? (
        <section ref={pop} id={popId} className="popover" role="dialog" aria-label="Scenario">
          <h2 className="popover__title">Scenario</h2>
          <ScenarioSentence full={false} />
          <ScenarioSliders />
          <PresetPills />
          <div className="popover__foot">
            <span className="orb-caption">Changes run straight away.</span>
            <button
              className="orb-btn orb-btn--quiet orb-btn--sm"
              onClick={() => {
                setSheet('none');
                onAnalyze();
              }}
            >
              All controls in Analyze <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
