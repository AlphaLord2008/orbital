/**
 * Diagnostics (WA-F7, WA-F8, WA-F9): what the run is, how far it agrees with itself, and what
 * evidence exists for it. Every value says what it is: computed at a sample, exact (closed form)
 * or measured in a registered test. No accuracy is claimed for a run without a tier.
 */
import { CONFORMS_TO_PYTHON, ENGINE_VERSION, R_EARTH } from '@orbital/engine';
import { StatusDone, TierBadge } from '../evidence/TierBadge';
import { evidenceFor, sci, type Evidence } from '../evidence/tiers';
import type { RunResult } from '../sim/protocol';
import { useStore } from '../state/store';
import { DriftPlot } from './DriftPlot';
import { formatK, group } from './format';
import { classification, formatE, sampleView, thirdReadout, useEvidence } from './runView';
import { ScenarioSentence } from './Scenario';

const km = (m: number, d = 3) => group(m / 1000, d);

/** Mantissa with thin-space groups, as in the designs: −2.940 336 × 10⁷. */
function sciLong(x: number): string {
  const s = sci(x, 7);
  return s.replace(/^(−?-?\d)\.(\d{3})(\d{3})/, '$1.$2 $3').replace('-', '−');
}

export function TierSummary({ ev }: { ev: Evidence }) {
  return (
    <div className="diag-tier">
      <TierBadge ev={ev} />
      <p className="orb-caption">
        {ev.tier === 1
          ? 'Exactly the v0.1.0 reference case. Results below are completed and published.'
          : ev.tier === 2
            ? `Exactly registered case ${String(ev.id)}. Its measured errors are below.`
            : ev.claim}
      </p>
    </div>
  );
}

export function StaleNotice() {
  const fieldError = useStore((s) => s.fieldError);
  const error = useStore((s) => s.error);
  const computing = useStore((s) => s.computing);
  const rs = useStore((s) => s.resultScenario);
  const cancelRun = useStore.getState().cancelRun;
  const last = rs
    ? `k = ${formatK(rs.k)}, ${group(rs.altitudeM / 1000, rs.altitudeM % 1000 ? 3 : 0)} km`
    : '';
  if (fieldError)
    return (
      <div className="orb-banner orb-banner--warning" role="status">
        <div className="orb-banner__body">
          <p className="orb-banner__title">Input needs attention</p>
          <p className="orb-banner__text">
            Everything below is the last valid run ({last}), dimmed.
          </p>
        </div>
      </div>
    );
  if (computing && computing.total >= 100_000) {
    const pct = (100 * computing.done) / computing.total;
    return (
      <div className="orb-banner diag-computing" role="status">
        <div className="orb-banner__body">
          <p className="orb-banner__text">
            Computing {group(computing.total)} steps <span className="num">{Math.round(pct)}%</span>{' '}
            · the previous run stays interactive
          </p>
          <div className="orb-progress">
            <div className="orb-progress__bar" style={{ width: `${pct.toFixed(1)}%` }} />
          </div>
        </div>
        <button className="orb-btn orb-btn--quiet orb-btn--sm" onClick={cancelRun}>
          Cancel
        </button>
      </div>
    );
  }
  if (error)
    return (
      <div className="orb-banner orb-banner--warning" role="status">
        <div className="orb-banner__body">
          <p className="orb-banner__title">These inputs were not run</p>
          <p className="orb-banner__text">
            {error} Everything below is the last valid run ({last}), dimmed.
          </p>
        </div>
      </div>
    );
  return null;
}

export function useStale(): boolean {
  const fieldError = useStore((s) => s.fieldError);
  const computing = useStore((s) => s.computing);
  const stale = useStore((s) => s.resultScenario !== s.scenario);
  return !!fieldError || !!computing || stale;
}

export function PrimaryReadouts({
  r,
  compact,
  variant = 'hero',
  stamp = true,
}: {
  r: RunResult;
  compact?: boolean;
  /** hero: Explore; present: presentation; tele: Analyze telemetry; phone: over the scene. */
  variant?: 'hero' | 'present' | 'tele' | 'phone';
  stamp?: boolean;
}) {
  const t = useStore((s) => s.t);
  const sv = sampleView(r, t);
  const third = thirdReadout(r);
  return (
    <div className={`diag-primary readouts readouts--${variant}`}>
      <dl className={`orb-primary${compact ? ' orb-primary--compact' : ''}`}>
        <div className="orb-primary__item">
          <dt>Altitude</dt>
          <dd>
            {group(sv.altKm, compact ? 3 : 2)}
            <span className="unit">km</span>
          </dd>
        </div>
        <div className="orb-primary__item">
          <dt>Speed</dt>
          <dd>
            {sv.speedKms.toFixed(compact ? 4 : 3)}
            <span className="unit">km/s</span>
          </dd>
        </div>
        <div className="orb-primary__item">
          <dt>
            {third.label} <span className="hud-exact">exact</span>
          </dt>
          <dd>
            {third.value}
            {third.unit ? <span className="unit">{third.unit}</span> : null}
          </dd>
        </div>
      </dl>
      {stamp ? <SampleStamp r={r} /> : null}
    </div>
  );
}

/** Which computed sample every readout above was read at (ADR-0005 R1). */
export function SampleStamp({ r }: { r: RunResult }) {
  const t = useStore((s) => s.t);
  const stale = useStale();
  const sv = sampleView(r, t);
  return (
    <span className="orb-stamp">
      sample {group(sv.k)} · t = {group(sv.t, r.run.dt % 1 === 0 ? 0 : 1)} s
      {stale ? ' · previous run' : ''}
    </span>
  );
}

function Tag({ children }: { children: 'run' | 'exact' }) {
  return <em className={`tag tag--${children}`}>{children}</em>;
}

export function OrbitElements({ r }: { r: RunResult }) {
  const ex = r.exact;
  return (
    <div className="diag-group">
      <div className="diag-group__head">
        <p className="orb-section-label">Orbit</p>
        <em className="tag tag--exact">exact · closed form</em>
      </div>
      <dl className="orb-kv kv-exact">
        <dt>Classification</dt>
        <dd className="diag-text">{classification(r)}</dd>
        <dt>Eccentricity</dt>
        <dd className="is-exact">{formatE(ex.e)}</dd>
        <dt>Periapsis altitude</dt>
        <dd className="is-exact">
          {km(ex.periapsisRadius - R_EARTH)}
          <span className="unit">km</span>
        </dd>
        <dt>Apoapsis altitude</dt>
        <dd className="is-exact">
          {ex.apoapsisRadius === null ? 'none' : km(ex.apoapsisRadius - R_EARTH)}
          {ex.apoapsisRadius === null ? null : <span className="unit">km</span>}
        </dd>
      </dl>
      {!ex.available && ex.unavailableReason ? (
        <p className="orb-caption">{ex.unavailableReason}</p>
      ) : null}
    </div>
  );
}

export function RunVsExact({ r }: { r: RunResult }) {
  const ex = r.exact;
  const d = r.diag;
  const rows: [string, string, string | null, 'run' | 'exact'][] = [];
  if (r.status === 'impact') {
    rows.push(['Impact detected', group(r.tEnd, 1), 's', 'run']);
    if (ex.timeToSurface !== null) {
      rows.push(['Surface crossing', group(ex.timeToSurface, 3), 's', 'exact']);
      rows.push(['Detection gap', group(r.tEnd - ex.timeToSurface, 3), 's', 'run']);
    }
  } else {
    if (d.firstPeriodRun !== null)
      rows.push(['First period', group(d.firstPeriodRun, 3), 's', 'run']);
    if (ex.period !== null && ex.available)
      rows.push(['First period', group(ex.period, 3), 's', 'exact']);
  }
  rows.push(['Altitude range', `${km(d.altMinRun, 2)}–${km(d.altMaxRun, 2)}`, 'km', 'run']);
  if (ex.apoapsisRadius !== null && ex.e < 1e-9)
    rows.push(['Altitude', km(ex.periapsisRadius - R_EARTH), 'km', 'exact']);
  else if (ex.apoapsisRadius !== null)
    rows.push([
      'Altitude',
      `${km(ex.periapsisRadius - R_EARTH, 2)}–${km(ex.apoapsisRadius - R_EARTH, 2)}`,
      'km',
      'exact',
    ]);
  return (
    <>
      <div className="diag-group__head">
        <p className="orb-section-label">This run vs exact</p>
      </div>
      <dl className="orb-kv">
        {rows.map(([label, value, unit, tag]) => (
          <div className="diag-kv-row" key={`${label} ${tag}`}>
            <dt>
              {label} <Tag>{tag}</Tag>
            </dt>
            <dd className={tag === 'exact' ? 'is-exact' : undefined}>
              {value}
              {unit ? <span className="unit">{unit}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function EvidenceCard({ ev }: { ev: Evidence }) {
  return (
    <div className={`orb-tier-card${ev.tier === 3 ? ' orb-tier-card--none' : ''}`}>
      <div>
        <TierBadge ev={ev} />
      </div>
      <p className="orb-tier-card__claim">{ev.claim}</p>
      {ev.rows.length ? (
        <table className="orb-gates" role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                Test
              </th>
              <th scope="col" role="columnheader">
                Limit
              </th>
              <th scope="col" role="columnheader">
                Measured
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {ev.rows.map((row) => (
              <tr key={row.test} role="row">
                <td role="cell">{row.test}</td>
                <td className="num" role="cell">
                  {row.limit}
                </td>
                <td className="num" role="cell">
                  {row.measured}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {ev.status ? (
        <div>
          <StatusDone text={ev.status.text} />
        </div>
      ) : null}
    </div>
  );
}

/** State at the sample played, from the sample's own state vector. */
function StateAtSample({ r }: { r: RunResult }) {
  const t = useStore((s) => s.t);
  const sv = sampleView(r, t);
  return (
    <>
      <div className="diag-group__head">
        <p className="orb-section-label">State at sample</p>
        <span className="diag-group__note">sample {group(sv.k)}</span>
      </div>
      <dl className="orb-kv">
        <dt>Specific energy ε</dt>
        <dd>
          {sciLong(sv.eps)}
          <span className="unit">J/kg</span>
        </dd>
        <dt>Angular momentum h</dt>
        <dd>
          {sciLong(sv.h)}
          <span className="unit">m²/s</span>
        </dd>
        <dt>Radius |r|</dt>
        <dd>
          {group((sv.altKm * 1000 + R_EARTH) / 1000, 3)}
          <span className="unit">km</span>
        </dd>
      </dl>
    </>
  );
}

/** Drift plots in full (running maximum and per-sample range), with the reading guide. */
function Drift({ r, ev }: { r: RunResult; ev: Evidence }) {
  const t = useStore((s) => s.t);
  const sv = sampleView(r, t);
  const d = r.diag;
  const eTitle = d.energyScale === 'eps0' ? 'Energy drift |Δε/ε₀|' : 'Energy drift |Δε|/(μ/r₀)';
  const gateLabel = ev.id ? `${ev.id} limit` : 'limit';
  // |r| is conserved only on a circle; on any other path its change is the orbit, not drift.
  const circular = r.exact.e < 1e-9 && r.status === 'completed';
  return (
    <>
      <div className="diag-group__head">
        <p className="orb-section-label">Numerical drift · self-consistency</p>
      </div>
      <DriftPlot
        title={eTitle}
        min={d.eMin}
        max={d.eMax}
        current={d.eMaxSoFar[sv.k] as number}
        k={sv.k}
        n={sv.n}
        tPlayed={sv.t}
        tEnd={r.tEnd}
        limit={ev.gates.energy !== null ? { value: ev.gates.energy, label: gateLabel } : null}
        legend={!circular}
      />
      {circular ? (
        <DriftPlot
          title="Radius drift |Δr|/r₀"
          min={d.rMin}
          max={d.rMax}
          current={d.rMaxSoFar[sv.k] as number}
          k={sv.k}
          n={sv.n}
          tPlayed={sv.t}
          tEnd={r.tEnd}
          limit={ev.gates.radius !== null ? { value: ev.gates.radius, label: gateLabel } : null}
          legend
        />
      ) : null}
      <p className="orb-caption">
        Drift is how far the run disagrees with itself: the line is the largest drift up to the
        sample played (the number above), the band the drift at each sample.{' '}
        {ev.tier === 3
          ? 'It is not accuracy, and no tested case measures accuracy for this run.'
          : `Accuracy against the exact solution is what ${String(ev.id)} measures, in the evidence above.`}
      </p>
    </>
  );
}

/** The two headline gates and the status; the full table is on the Evidence tab. */
function EvidenceSummary({ ev }: { ev: Evidence }) {
  const setTab = useStore.getState().setTab;
  const rows = ev.rows.slice(0, 2);
  return (
    <div className={`ev-summary${ev.tier === 3 ? ' ev-summary--none' : ''}`}>
      <p className="ev-summary__claim">
        <strong>Validation evidence{ev.id ? ` · ${ev.id}.` : '.'}</strong> {ev.claim}
      </p>
      {rows.length ? (
        <table className="orb-gates ev-summary__gates" role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                Test
              </th>
              <th scope="col" role="columnheader">
                Limit
              </th>
              <th scope="col" role="columnheader">
                Measured
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr key={row.test} role="row">
                <td role="cell">{row.test}</td>
                <td className="num" role="cell">
                  {row.limit}
                </td>
                <td className="num" role="cell">
                  {row.measured}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <div className="ev-summary__foot">
        {ev.status ? <StatusDone text={ev.status.text} /> : <span />}
        {ev.rows.length ? (
          <button
            className="orb-btn orb-btn--quiet orb-btn--sm"
            onClick={() => {
              setTab('evidence');
            }}
          >
            All {ev.rows.length} gates <span aria-hidden="true">→</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Analyze · Diagnostics: what this run is and how it compares with the exact solution. */
export function DiagnosticsTab({ touch }: { touch?: boolean }) {
  const r = useStore((s) => s.result);
  const ev = useEvidence();
  const stale = useStale();
  if (!r || !ev) return <p className="orb-caption">Computing the first orbit…</p>;
  return (
    <>
      <StaleNotice />
      <TierSummary ev={ev} />
      <ScenarioSentence full touch={touch ?? false} />
      <div className={`diag-body${stale ? ' is-stale' : ''}`}>
        <div className="diag-group">
          <div className="diag-group__head">
            <p className="orb-section-label">Telemetry</p>
            <SampleStamp r={r} />
          </div>
          <PrimaryReadouts r={r} variant="tele" stamp={false} />
        </div>
        <OrbitElements r={r} />
        <div className="diag-group">
          <RunVsExact r={r} />
        </div>
        <EvidenceSummary ev={ev} />
      </div>
    </>
  );
}

/** Analyze · Evidence: every gate, the drift in full, the state at the sample, the report. */
export function EvidenceTab() {
  const r = useStore((s) => s.result);
  const ev = useEvidence();
  const stale = useStale();
  if (!r || !ev) return <p className="orb-caption">Computing the first orbit…</p>;
  return (
    <div className={`diag-body${stale ? ' is-stale' : ''}`}>
      <EvidenceCard ev={ev} />
      <div className="diag-group">
        <Drift r={r} ev={ev} />
      </div>
      <div className="diag-group">
        <StateAtSample r={r} />
      </div>
      <CopyReport />
      <BuildMeta />
    </div>
  );
}

/** Build, engine and conformance (WA-F14): which code produced every number on the page. */
export function BuildMeta({ className = '' }: { className?: string }) {
  return (
    <p className={`hud-meta ${className}`}>
      Web Alpha · build {__ORBITAL_COMMIT__} · engine {ENGINE_VERSION} · browser engine conformance:{' '}
      {CONFORMS_TO_PYTHON === null ? 'Pending' : `Python orbital ${CONFORMS_TO_PYTHON}`}
    </p>
  );
}

/** WA-E8: everything needed to reproduce and discuss this run, as plain text. */
export function diagnosticReport(): string {
  const s = useStore.getState();
  const r = s.result;
  const rs = s.resultScenario;
  if (!r || !rs) return 'No run.';
  const sv = sampleView(r, s.t);
  const evd = evidenceFor(rs, r.run.nSteps);
  const d =
    rs.duration.kind === 'orbits'
      ? `${String(rs.duration.n)} orbits`
      : `${String(rs.duration.s)} s`;
  const lines = [
    `ORBITAL Web Alpha · build ${__ORBITAL_COMMIT__}`,
    `Link: ${location.href}`,
    `Inputs: altitude ${String(rs.altitudeM)} m · k ${String(rs.k)} · Δt ${String(rs.dtS)} s · ${d} · ${group(r.run.nSteps)} steps`,
    `Evidence: ${evd.label}${evd.id ? ` ${evd.id}` : ''} (tier ${String(evd.tier)}). ${evd.claim}`,
    `Classification (exact): ${classification(r)} · e = ${String(r.exact.e)}`,
    `At sample ${String(sv.k)} (t = ${String(sv.t)} s): altitude ${sv.altKm.toFixed(6)} km · speed ${sv.speedKms.toFixed(6)} km/s · ε ${sv.eps.toExponential(9)} J/kg · h ${sv.h.toExponential(9)} m²/s`,
    `Drift to this sample (self-consistency): energy ${sci(r.diag.eMaxSoFar[sv.k] as number)} · radius ${sci(r.diag.rMaxSoFar[sv.k] as number)}`,
    `Run status: ${r.status} at t = ${String(r.tEnd)} s`,
  ];
  for (const row of evd.rows) lines.push(`  ${row.test}: ${row.measured} (limit ${row.limit})`);
  return lines.join('\n');
}

function CopyReport() {
  const announce = useStore.getState().announce;
  return (
    <button
      className="orb-btn orb-btn--quiet orb-btn--sm diag-copy"
      onClick={() => {
        void navigator.clipboard.writeText(diagnosticReport()).then(
          () => {
            announce('Diagnostic report copied.');
          },
          () => {
            announce('Could not copy: the browser blocked clipboard access.');
          },
        );
      }}
    >
      Copy diagnostic report
    </button>
  );
}
