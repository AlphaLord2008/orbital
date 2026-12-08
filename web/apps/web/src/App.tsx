/**
 * WA-6B layout: the approved hybrid. Concept B's observatory (full-bleed Explore, contextual
 * scenario chip, floating playback capsule, presentation mode), Concept C's linked figures and
 * scenario sentence in Analyze, and Concept A's altitude-strip timeline, T+ clock and telemetry
 * hierarchy. Every HUD block that would cover the orbit is marked `data-occludes`, so the scene
 * frames the orbit in the space left free (Scene.tsx) and telemetry never sits on the Earth.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { TierBadge } from './evidence/TierBadge';
import { Overlay } from './scene/Overlay';
import { Scene } from './scene/Scene';
import { ownership } from './sim/lifetime';
import { type CameraPreset, type Mode, type Tab, useStore } from './state/store';
import { Dialogs } from './ui/Dialogs';
import { useCsv } from './ui/downloadCsv';
import {
  BuildMeta,
  DiagnosticsTab,
  EvidenceTab,
  PrimaryReadouts,
  StaleNotice,
  useStale,
} from './ui/Diagnostics';
import { Figures } from './ui/Figures';
import * as I from './ui/icons';
import { classification, formatE, headline, useEvidence } from './ui/runView';
import {
  PresetPills,
  ScenarioChip,
  ScenarioSentence,
  ScenarioSliders,
  useScenarioName,
} from './ui/Scenario';
import { PresetSelect, ScenarioFields } from './ui/ScenarioControls';
import { Capsule, RateSeg, StepButtons, TimeReadout } from './ui/Transport';

// Phones in portrait, any short landscape screen where the desktop panels cannot fit (WA-A12),
// and portrait tablets up to 900 px wide, where the drawer would cover the orbit: they get the
// bottom sheet (the design system's drawer layout for tablets).
const PHONE =
  '(max-width: 760px), (max-height: 500px), (max-width: 900px) and (orientation: portrait)';
function usePhone(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(PHONE);
      m.addEventListener('change', cb);
      return () => {
        m.removeEventListener('change', cb);
      };
    },
    () => matchMedia(PHONE).matches,
  );
}

/** The mark: Earth, an orbit tilted −24° and the spacecraft on it. */
function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg className="wm__mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="7.2" fill="currentColor" />
      <ellipse
        cx="16"
        cy="16"
        rx="14.2"
        ry="6.2"
        transform="rotate(-24 16 16)"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle
        cx="28.4"
        cy="10.6"
        r="2.9"
        fill="var(--accent-spacecraft)"
        stroke="var(--bg-space)"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function Wordmark({ tagline }: { tagline: boolean }) {
  return (
    <div className="wm">
      <Mark />
      <h1 className="wm__name hud-brand__name">ORBITAL</h1>
      {tagline ? (
        <span className="wm__tag">Every computed orbit is integrated step by step.</span>
      ) : null}
    </div>
  );
}

function ModeSwitch({ touch }: { touch?: boolean }) {
  const mode = useStore((s) => s.mode);
  const setMode = useStore.getState().setMode;
  const item = (m: Mode, label: string) => (
    <button
      className="modes__item"
      role="radio"
      aria-checked={mode === m}
      onClick={() => {
        setMode(m);
      }}
    >
      {label}
    </button>
  );
  return (
    <div
      className={`modes${touch ? ' modes--touch' : ''}`}
      role="radiogroup"
      aria-label="Interface mode"
    >
      {item('explore', 'Explore')}
      {item('analyze', 'Analyze')}
    </div>
  );
}

function CopyLink() {
  const [done, setDone] = useState(false);
  const announce = useStore.getState().announce;
  return (
    <button
      className="navbtn navbtn--pill"
      onClick={() => {
        void navigator.clipboard.writeText(location.href).then(
          () => {
            setDone(true);
            announce('Link copied. It reopens this exact run.');
            setTimeout(() => {
              setDone(false);
            }, 2000);
          },
          () => {
            announce('Could not copy: the browser blocked clipboard access.');
          },
        );
      }}
    >
      <I.Link />
      {done ? 'Copied' : 'Copy link'}
    </button>
  );
}

function Header({ phone }: { phone: boolean }) {
  const { setDialog, setPresentation } = useStore.getState();
  if (phone)
    return (
      <header className="hud-header hud-header--phone hud-layer" data-occludes="top">
        <Wordmark tagline={false} />
        <ModeSwitch touch />
        <button
          className="navbtn navbtn--icon navbtn--touch"
          aria-label="Data view"
          title="Data view"
          onClick={() => {
            setDialog('data');
          }}
        >
          <I.Table />
        </button>
        <a
          className="navbtn navbtn--icon navbtn--touch"
          href="methodology.html"
          aria-label="How this works"
        >
          <I.Info />
        </a>
      </header>
    );
  return (
    <header className="hud-header hud-layer" data-occludes="top">
      <Wordmark tagline />
      <ModeSwitch />
      <nav className="hud-nav" aria-label="Site">
        <a className="navbtn" href="methodology.html">
          How this works
        </a>
        <button
          className="navbtn navbtn--icon"
          aria-label="Data view"
          title="Data view"
          onClick={() => {
            setDialog('data');
          }}
        >
          <I.Table />
        </button>
        <button
          className="navbtn navbtn--icon"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          onClick={() => {
            setDialog('shortcuts');
          }}
        >
          <I.Keyboard />
        </button>
        <button
          className="navbtn navbtn--icon"
          aria-label="Presentation mode"
          title="Presentation mode (P)"
          onClick={() => {
            setPresentation(true);
          }}
        >
          <I.Present />
        </button>
        <CopyLink />
      </nav>
    </header>
  );
}

function CameraSeg({ touch }: { touch?: boolean | undefined }) {
  const req = useStore((s) => s.cameraRequest);
  const request = useStore.getState().requestCamera;
  const item = (p: CameraPreset, label: string) => (
    <button
      className="camseg__item"
      aria-pressed={req.seq > 0 && req.preset === p}
      onClick={() => {
        request(p);
      }}
    >
      {label}
    </button>
  );
  return (
    <div className={`camseg${touch ? ' camseg--touch' : ''}`} role="group" aria-label="Camera">
      {item('top', 'Top-down')}
      {item('oblique', 'Oblique')}
      {item('fit', 'Fit orbit')}
    </div>
  );
}

function Switch(p: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button className="orb-switch" role="switch" aria-checked={p.on} onClick={p.onToggle}>
      <span className="orb-switch__track">
        <span className="orb-switch__knob" />
      </span>
      {p.label}
    </button>
  );
}

function ViewInspection({ touch, camera }: { touch?: boolean | undefined; camera?: boolean }) {
  const showExact = useStore((s) => s.showExact);
  const showVelocity = useStore((s) => s.showVelocity);
  const { toggleExact, toggleVelocity } = useStore.getState();
  return (
    <div className="setup-view">
      <p className="orb-section-label">View and inspection</p>
      {camera ? <CameraSeg touch={touch} /> : null}
      <div className="setup-switches">
        <Switch on={showVelocity} label="Velocity direction" onToggle={toggleVelocity} />
        <Switch on={showExact} label="Exact solution" onToggle={toggleExact} />
      </div>
    </div>
  );
}

/** Analyze · Setup: every input with its slider, the preset list, and the scene's switches. */
function SetupTab({ touch }: { touch?: boolean }) {
  return (
    <div className="setup">
      <div className="setup__preset">
        <span className="orb-section-label">Preset</span>
        <PresetSelect touch={touch ?? false} />
      </div>
      <ScenarioFields full touch={touch} />
      <ViewInspection touch={touch} camera={touch ?? false} />
    </div>
  );
}

const TABS: readonly (readonly [Tab, string])[] = [
  ['diagnostics', 'Diagnostics'],
  ['evidence', 'Evidence'],
  ['setup', 'Setup'],
];

/*
 * App regions, dialogs and the tab panels are named with aria-label holding the visible
 * heading's exact text, not aria-labelledby: in CI, Playwright's Firefox content process segfaults
 * when axe computes the app's region name through aria-labelledby
 * (docs/validation/wa5-firefox-axe-crash.md). The accessible names are unchanged.
 */
function Tabs({ touch }: { touch?: boolean }) {
  const tab = useStore((s) => s.tab);
  const setTab = useStore.getState().setTab;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div
      className={`tabs${touch ? ' tabs--touch' : ''}`}
      role="tablist"
      aria-label="Analyze"
      onKeyDown={(e) => {
        const i = TABS.findIndex(([id]) => id === tab);
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const j = (i + d + TABS.length) % TABS.length;
        setTab(TABS[j]?.[0] ?? 'diagnostics');
        refs.current[j]?.focus();
      }}
    >
      {TABS.map(([id, label], i) => (
        <button
          key={id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="tabs__item"
          role="tab"
          id={`tab-${id}`}
          aria-selected={tab === id}
          aria-controls="tabpanel"
          tabIndex={tab === id ? 0 : -1}
          onClick={() => {
            setTab(id);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function TabPanel({ touch }: { touch?: boolean }) {
  const tab = useStore((s) => s.tab);
  return (
    <div
      className="tabpanel"
      role="tabpanel"
      id="tabpanel"
      aria-label={TABS.find(([id]) => id === tab)?.[1]}
      tabIndex={0}
    >
      {tab === 'diagnostics' ? (
        <DiagnosticsTab touch={touch ?? false} />
      ) : tab === 'evidence' ? (
        <EvidenceTab />
      ) : (
        <SetupTab touch={touch ?? false} />
      )}
    </div>
  );
}

/** Analyze (desktop): the right-hand drawer. */
function Drawer() {
  return (
    <section
      className="drawer hud-panel hud-panel--right hud-layer"
      aria-label="Analyze"
      data-occludes="right"
    >
      <Tabs />
      <TabPanel />
      <BuildMeta className="drawer__meta" />
    </section>
  );
}

/** Analyze (desktop): transport and the linked figures under the scene. */
function Dock() {
  const ev = useEvidence();
  return (
    <section
      className="dock hud-panel hud-layer"
      aria-label="Playback and figures"
      data-occludes="bottom"
    >
      <div className="dock__transport" role="group" aria-label="Playback">
        <div className="dock__buttons">
          <StepButtons samples />
        </div>
        <TimeReadout />
        <RateSeg all />
      </div>
      {ev ? <Figures ev={ev} /> : <div className="figs" />}
    </section>
  );
}

/** Explore readouts: tier, a closed-form headline, the class, three sample readouts. */
function Readouts({ variant }: { variant: 'hero' | 'present' | 'phone' }) {
  const r = useStore((s) => s.result);
  const ev = useEvidence();
  const stale = useStale();
  const computing = useStore((s) => s.computing);
  const cls =
    variant === 'present'
      ? 'pres-readouts'
      : variant === 'phone'
        ? 'phone-readouts'
        : 'hud-readouts';
  if (!r || !ev)
    return (
      <section className={`${cls} hud-layer`} aria-label="Readouts">
        <p className="orb-caption">{computing ? 'Computing the first orbit…' : 'No result yet.'}</p>
      </section>
    );
  return (
    <section
      className={`${cls} hud-layer`}
      aria-label="Readouts"
      data-occludes={variant === 'hero' ? 'left' : 'bottom'}
    >
      {variant === 'phone' ? null : <StaleNotice />}
      <div className={`readouts__body${stale ? ' is-stale' : ''}`}>
        <div className="readouts__head">
          <TierBadge ev={ev} />
        </div>
        {variant === 'phone' ? null : (
          <>
            <p className="readouts__title">{headline(r)}</p>
            <p className="readouts__kind hud-kind">
              {classification(r)} · e = {formatE(r.exact.e)}
            </p>
          </>
        )}
        <PrimaryReadouts r={r} variant={variant} stamp={variant !== 'present'} />
        {variant === 'hero' && !r.exact.available && r.exact.unavailableReason ? (
          <p className="orb-caption">{r.exact.unavailableReason}</p>
        ) : null}
        {variant === 'hero' && r.status === 'impact' ? (
          <p className="orb-caption">
            The run stopped at the first sample with |r| ≤ R<sub>E</sub>. It is never extrapolated
            to the surface.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function Legend() {
  const showExact = useStore((s) => s.showExact);
  const showVelocity = useStore((s) => s.showVelocity);
  return (
    <div className="legend hud-legend hud-layer" aria-hidden="true">
      <span className="legend__item">
        Computed past
        <span className="orb-legend__past" />
      </span>
      <span className="legend__item">
        Computed future
        <span className="orb-legend__future" />
      </span>
      {showExact ? (
        <>
          <span className="legend__item">
            Exact solution
            <span className="orb-legend__analytic" />
          </span>
          <span className="legend__item">
            Exact position now
            <span className="orb-legend__ghost" />
          </span>
        </>
      ) : null}
      {showVelocity ? (
        <span className="legend__item">
          Velocity direction
          <span className="orb-mk-velocity" />
        </span>
      ) : null}
    </div>
  );
}

/** What the Earth image is and is not: credited, and its lighting labelled as illustrative. */
function EarthCaption() {
  return (
    <p className="earth-caption hud-layer">
      <span>
        <strong>Earth:</strong> NASA Blue Marble
      </span>
      <span>Illustrative lighting, not the Sun</span>
    </p>
  );
}

/** Exports of ordinary runs are over before a notice could be read. */
const LONG_EXPORT_ROWS = 100_000;

/** Not a live region itself: a waiting change is announced by the store (`announce`). */
function ExportNotice() {
  const held = useStore((s) => s.held);
  return (
    <div className="orb-banner">
      <div className="orb-banner__body">
        <p className="orb-banner__text">
          Writing the CSV.{' '}
          {held
            ? 'Your latest change runs as soon as the file is ready.'
            : 'New runs wait until the file is ready.'}
        </p>
      </div>
      {held ? (
        <button
          className="orb-btn orb-btn--quiet orb-btn--sm"
          onClick={() => {
            useStore.getState().cancelRun();
          }}
        >
          Discard change
        </button>
      ) : null}
    </div>
  );
}

/**
 * Notices over the scene. The export notice comes first and is its own element, so another notice
 * appearing or going (a field error clears as a popover closes) neither hides it nor moves its
 * button while it is being pressed.
 */
function SceneBanner() {
  const fieldError = useStore((s) => s.fieldError);
  const linkError = useStore((s) => s.linkError);
  const exporting = useStore((s) => s.exporting);
  const held = useStore((s) => s.held);
  const rows = useCsv((s) => s.rows);
  const writing = exporting && (held || rows >= LONG_EXPORT_ROWS);
  if (!writing && !linkError && !fieldError) return null;
  return (
    <div className="scene-banner">
      {writing ? <ExportNotice /> : null}
      {linkError ? (
        <div className="orb-banner orb-banner--warning" role="alert">
          <div className="orb-banner__body">
            <p className="orb-banner__text">
              This link could not be opened. {linkError} Showing the reference case V0 instead.
            </p>
          </div>
          <button
            className="orb-iconbtn"
            aria-label="Dismiss"
            onClick={() => {
              useStore.setState({ linkError: null });
            }}
          >
            <I.Close />
          </button>
        </div>
      ) : fieldError ? (
        <div className="orb-banner orb-banner--warning" role="status">
          <div className="orb-banner__body">
            <p className="orb-banner__text">
              Showing the last valid run · fix the {fieldError.label.toLowerCase()} in the scenario
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Presentation() {
  const setPresentation = useStore.getState().setPresentation;
  return (
    <>
      <header className="hud-header hud-header--pres hud-layer" data-occludes="top">
        <Wordmark tagline />
        <button
          className="navbtn"
          onClick={() => {
            setPresentation(false);
          }}
        >
          Presentation · <span className="orb-kbd">Esc</span> to leave
        </button>
      </header>
      <Readouts variant="present" />
      <div className="hud-bottom hud-bottom--pres hud-layer" data-occludes="bottom">
        <Capsule variant="present" />
      </div>
      <EarthCaption />
    </>
  );
}

/** Publish the sheet's height so the 3D view frames the orbit above it. */
function useSheetHeight() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      root.style.setProperty('--sheet-h', `${String(Math.round(r.height))}px`);
      root.style.setProperty('--sheet-w', `${String(Math.round(r.width))}px`);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--sheet-h');
      root.style.removeProperty('--sheet-w');
    };
  });
  return ref;
}

function PhoneSheet() {
  const sheetRef = useSheetHeight();
  const sheet = useStore((s) => s.sheet);
  const mode = useStore((s) => s.mode);
  const { setSheet, setMode, setTab } = useStore.getState();
  const { id, name } = useScenarioName();
  if (sheet === 'controls')
    return (
      <section
        className="orb-sheet phone-sheet phone-sheet--tall hud-layer"
        aria-label="Scenario"
        id="controls"
        ref={sheetRef}
      >
        <span className="orb-sheet__handle" aria-hidden="true" />
        <div className="phone-sheet__head">
          <h2>Scenario</h2>
          <button
            className="navbtn navbtn--touch"
            onClick={() => {
              setSheet('none');
            }}
          >
            Done
          </button>
        </div>
        <div className="phone-sheet__body">
          <ScenarioSentence full={false} touch />
          <ScenarioSliders touch />
          <PresetPills touch />
          <button
            className="wide-btn"
            onClick={() => {
              setMode('analyze');
              setTab('setup');
              setSheet('diagnostics');
            }}
          >
            <I.Sliders />
            All controls in Analyze
          </button>
          <p className="orb-caption">Changes run straight away.</p>
        </div>
      </section>
    );
  if (sheet === 'diagnostics' && mode === 'analyze')
    return (
      <section
        className="orb-sheet phone-sheet phone-sheet--tall hud-layer"
        aria-label="Analyze"
        id="controls"
        ref={sheetRef}
      >
        <span className="orb-sheet__handle" aria-hidden="true" />
        <div className="phone-sheet__tabs">
          <Tabs touch />
          <button
            className="navbtn navbtn--touch"
            onClick={() => {
              setSheet('none');
            }}
          >
            Done
          </button>
        </div>
        <div className="phone-sheet__body">
          <TabPanel touch />
          <BuildMeta />
        </div>
      </section>
    );
  return (
    <section className="orb-sheet phone-sheet hud-layer" aria-label="Run" ref={sheetRef}>
      <span className="orb-sheet__handle" aria-hidden="true" />
      <Capsule variant="phone" />
      <div className="phone-sheet__row">
        <button
          className="chip chip--phone"
          onClick={() => {
            setSheet('controls');
          }}
        >
          {id ? <span className="chip__id">{id}</span> : null}
          <span className="chip__name">{name}</span>
          <I.Sliders />
          <span className="visually-hidden">Scenario</span>
        </button>
        {mode === 'analyze' ? (
          <button
            className="ratepill"
            onClick={() => {
              setSheet('diagnostics');
            }}
          >
            Diagnostics
          </button>
        ) : (
          <RateSeg cycle />
        )}
      </div>
    </section>
  );
}

function LiveRegion() {
  const a = useStore((s) => s.announcement);
  const seq = useStore((s) => s.lastRun?.seq);
  const r = useStore((s) => s.result);
  const ev = useEvidence();
  const [text, setText] = useState('');
  // Announce a finished run once input settles, not every slider tick.
  useEffect(() => {
    if (!r || !ev || seq === undefined) return;
    const id = setTimeout(() => {
      setText(`Run ready: ${classification(r)}. ${ev.label}${ev.id ? ` ${ev.id}` : ''}.`);
    }, 800);
    return () => {
      clearTimeout(id);
    };
  }, [seq, r, ev]);
  useEffect(() => {
    if (!a.seq) return;
    const id = setTimeout(() => {
      setText(a.text);
    }, 0);
    return () => {
      clearTimeout(id);
    };
  }, [a]);
  return (
    <div className="visually-hidden" aria-live="polite" role="status">
      {text}
    </div>
  );
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.closest('input, select, textarea, [contenteditable]') !== null;
      const s = useStore.getState();
      if (e.key === 'Escape' && s.presentation) {
        s.setPresentation(false);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || s.dialog !== 'none') return;
      if (e.key === '?') {
        e.preventDefault();
        s.setDialog('shortcuts');
      } else if (e.key === 'p' || e.key === 'P') {
        s.setPresentation(!s.presentation);
      } else if (e.key === ' ' && !el.closest('button, [role="slider"], a')) {
        e.preventDefault();
        s.setPlaying(!s.playing);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);
}

/**
 * Tells the result owner which run the interface now shows. It is the last child of the app, so
 * its effect runs after React has committed that run everywhere (sim/lifetime.ts).
 */
function ResultShown() {
  const r = useStore((s) => s.result);
  useEffect(() => {
    if (r) ownership.shown(r);
  }, [r]);
  return null;
}

export function App() {
  const mode = useStore((s) => s.mode);
  const lastRun = useStore((s) => s.lastRun);
  const runR0 = useStore((s) => s.result?.run.r0[0]);
  const presentation = useStore((s) => s.presentation);
  const fieldError = useStore((s) => s.fieldError);
  const sheet = useStore((s) => s.sheet);
  const phone = usePhone();
  useShortcuts();
  useEffect(() => {
    const s = useStore.getState();
    s.initFromUrl(location.search);
    if (!location.search) s.setRate(60);
  }, []);
  const toAnalyzeSetup = () => {
    const s = useStore.getState();
    s.setMode('analyze');
    s.setTab('setup');
  };
  return (
    <main
      className={`orb app app--${mode}${presentation ? ' app--presentation' : ''}${phone ? ' app--phone' : ''}${
        fieldError ? ' app--invalid' : ''
      }`}
      data-run-ms={lastRun ? lastRun.ms.toFixed(1) : undefined}
      data-run-steps={lastRun?.steps}
      data-run-cached={lastRun?.cached}
      data-run-seq={lastRun?.seq}
      data-run-r0={runR0}
    >
      <a className="skip-link" href="#controls">
        Skip to controls
      </a>
      <Scene />
      <Overlay />
      <SceneBanner />
      {presentation ? (
        <Presentation />
      ) : phone ? (
        <>
          <Header phone />
          {sheet === 'none' ? <Readouts variant="phone" /> : null}
          <PhoneSheet />
        </>
      ) : (
        <>
          <Header phone={false} />
          <ScenarioChip onAnalyze={toAnalyzeSetup} />
          <div className="scene-tools hud-layer">
            <CameraSeg />
            <Legend />
          </div>
          {mode === 'analyze' ? (
            <>
              <Drawer />
              <Dock />
            </>
          ) : (
            <>
              <Readouts variant="hero" />
              <div className="hud-bottom hud-layer" data-occludes="bottom">
                <Capsule variant="explore" />
              </div>
              <BuildMeta className="page-meta hud-layer" />
            </>
          )}
          <EarthCaption />
        </>
      )}
      <Dialogs />
      <LiveRegion />
      <ResultShown />
    </main>
  );
}
