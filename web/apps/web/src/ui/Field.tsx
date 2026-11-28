/**
 * A numeric input with its slider (WA-F1): both edit the same value through the one schema
 * (WA-E1). Typing commits on Enter or blur; an invalid value is reported, never clamped, and the
 * last valid run stays on screen (WA-E2). The slider snaps to the field's displayed precision and
 * is a native range input underneath, so keyboard and screen readers get it for free (WA-A4).
 */
import { useEffect, useId, useState } from 'react';
import { FIELDS, type FieldId, fromSlider, parseField, toSlider } from '../sim/schema';
import { useStore } from '../state/store';

export interface FieldProps {
  field: FieldId;
  value: number;
  onCommit: (v: number) => void;
  /** Values the slider snaps to when within 0.5 % of the travel (e.g. k = 1 and √2 marks). */
  marks?: readonly { value: number; label: string }[];
  help?: React.ReactNode | undefined;
  format?: (v: number) => string;
  slider?: boolean;
  touch?: boolean | undefined;
  label?: string;
  /**
   * 'both' (default): labelled input and slider. 'input': the input alone, inline in a scenario
   * sentence (its label is visually hidden; the sentence shows errors through `describedBy`).
   * 'slider': the slider alone, for a sentence's input elsewhere on the same card.
   */
  parts?: 'both' | 'input' | 'slider';
  /** Id of the sentence-level message element ('input' parts). */
  describedBy?: string | undefined;
  /** Labels under the slider's ends, e.g. its range. */
  ends?: readonly [string, string] | undefined;
}

export function Field(p: FieldProps) {
  const f = FIELDS[p.field];
  const id = useId();
  // A draft and its error belong to the value they were typed against: when the value changes
  // from elsewhere (preset, link, slider), they are obsolete.
  const [edit, setEdit] = useState<{ for: number; draft: string | null; err: string | null }>({
    for: p.value,
    draft: null,
    err: null,
  });
  const current = edit.for === p.value ? edit : { for: p.value, draft: null, err: null };
  const { draft, err } = current;
  const setDraft = (d: string | null) => {
    setEdit((e) => ({ ...(e.for === p.value ? e : { err: null }), for: p.value, draft: d }));
  };
  const setErr = (x: string | null) => {
    setEdit((e) => ({ ...(e.for === p.value ? e : { draft: null }), for: p.value, err: x }));
  };
  const [active, setActive] = useState(false);
  const setFieldError = useStore.getState().setFieldError;
  const label = p.label ?? f.label;
  const fmt = p.format ?? ((v: number) => v.toFixed(f.digits));
  const shown = draft ?? fmt(p.value);

  const parts = p.parts ?? 'both';
  const reports = parts !== 'slider'; // a bare slider never holds a typed draft
  useEffect(() => {
    if (reports) setFieldError(err ? { field: p.field, label, message: err } : null);
  }, [err, p.field, label, setFieldError, reports]);
  useEffect(
    () => () => {
      if (reports && useStore.getState().fieldError?.field === p.field) setFieldError(null);
    },
    [p.field, setFieldError, reports],
  );

  const commit = () => {
    if (draft === null) return;
    const r = parseField(p.field, draft);
    if (!r.ok) {
      setErr(r.message);
      return;
    }
    setErr(null);
    setDraft(null);
    if (r.value !== p.value) p.onCommit(r.value);
  };

  const steps = f.scale === 'linear' ? Math.round((f.max - f.min) * 10 ** f.digits) : 1000;
  const u = toSlider(p.field, p.value);
  const fromStep = (i: number) => {
    let v = fromSlider(p.field, i / steps);
    for (const m of p.marks ?? [])
      if (Math.abs(toSlider(p.field, m.value) - i / steps) < 0.005) v = m.value;
    return v;
  };
  const pct = `${(100 * u).toFixed(2)}%`;
  const msgId = p.describedBy ?? `${id}-m`;
  const input = (
    <span
      className={`orb-num${p.touch ? ' orb-num--touch' : ''}${err ? ' orb-num--error' : ''}${
        parts === 'input' ? ' orb-num--inline' : ''
      }`}
    >
      <input
        id={id}
        value={shown}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={!!err}
        aria-describedby={err || p.help || p.describedBy ? msgId : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          if (err) setErr(parseField(p.field, e.target.value).ok ? null : err);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape' && (draft !== null || err)) {
            e.stopPropagation(); // the first Esc abandons the edit, not the popover
            setDraft(null);
            setErr(null);
          }
        }}
      />
      <span className="orb-num__unit">{f.unit}</span>
    </span>
  );
  const slider = (
    <div
      className={`orb-slider${p.touch ? ' orb-slider--touch' : ''}${active ? ' is-active' : ''}`}
    >
      <span className="orb-slider__rail" />
      <span className="orb-slider__fill" style={{ width: pct }} />
      {(p.marks ?? []).map((m) => (
        <span
          key={m.label}
          className="orb-slider__mark"
          style={{ left: `${(100 * toSlider(p.field, m.value)).toFixed(2)}%` }}
        />
      ))}
      <span className="orb-slider__thumb" style={{ left: pct }} />
      <input
        type="range"
        className="orb-slider__input"
        aria-label={`${label} slider`}
        min={0}
        max={steps}
        step={1}
        value={Math.round(u * steps)}
        aria-valuetext={`${fmt(p.value)} ${f.unit === '×' ? 'times circular speed' : f.unit}`}
        onPointerDown={() => {
          setActive(true);
        }}
        onPointerUp={() => {
          setActive(false);
        }}
        onBlur={() => {
          setActive(false);
        }}
        onChange={(e) => {
          const v = fromStep(Number(e.target.value));
          setErr(null);
          setDraft(null);
          if (v !== p.value) p.onCommit(v);
        }}
      />
    </div>
  );
  if (parts === 'input')
    return (
      <span className="sent-field">
        <label className="visually-hidden" htmlFor={id}>
          {label}
        </label>
        {input}
      </span>
    );
  if (parts === 'slider')
    return (
      <div className="orb-field orb-field--slider-only">
        {slider}
        {p.ends ? (
          <div className="orb-slider__ends" aria-hidden="true">
            <span>{p.ends[0]}</span>
            {(p.marks ?? []).map((m) => (
              <span
                key={m.label}
                className="orb-slider__mark-label"
                style={{ left: `${(100 * toSlider(p.field, m.value)).toFixed(2)}%` }}
              >
                {m.label}
              </span>
            ))}
            <span>{p.ends[1]}</span>
          </div>
        ) : null}
      </div>
    );
  return (
    <div className={`orb-field${err ? ' orb-field--error' : ''}`}>
      <div className="orb-field__top">
        <label className="orb-field__label" htmlFor={id}>
          {label}
        </label>
        {input}
      </div>
      {p.slider === false ? null : slider}
      {err ? (
        <p className="orb-field__msg" id={msgId} role="alert">
          {err}
        </p>
      ) : p.help ? (
        <p className="orb-field__msg" id={msgId}>
          {p.help}
        </p>
      ) : null}
    </div>
  );
}
