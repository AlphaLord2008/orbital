// Consolidates a wa6-validate.sh output directory into results.json and summary.md.
// Reads only what the runs recorded; judges against the class A requirements of
// docs/requirements-web-alpha.md §6.2 and amendment A1 (no threshold is defined here that the
// specs do not already enforce, except the class A budgets, which are quoted, not changed).
//
//   node wa6-summary.mjs <output-dir>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = process.argv[2];
const runsDir = join(OUT, 'runs');
const env = JSON.parse(readFileSync(join(OUT, 'environment.json'), 'utf8'));
const index = readFileSync(join(runsDir, 'index.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

/** Class A, §6.2 and amendment A1. */
const CLASS_A = {
  fps: 59.5, // "60 fps": 59.5 and above reads as 60 at a 60 Hz frame clock
  p95FrameMs: 25, // 1.5 × 16.7 ms
  inpMs: 200, // §6.3.5, also gated inside perf.spec on hardware
  inputToOrbitP95Ms: 100,
  longTasks: 0, // no long task > 50 ms (§6.3.1)
  blockingShare: 0.05, // steady playback blocking ≤ 5 % of wall time (8 s window)
};
const PLAYBACK_WINDOW_MS = 8000;

function* tests(suite) {
  for (const s of suite.specs ?? [])
    for (const t of s.tests ?? []) yield { title: s.title, file: s.file ?? suite.file, t };
  for (const c of suite.suites ?? []) yield* tests(c);
}

function readReport(id) {
  const p = join(runsDir, `${id}.json`);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function parseRun(meta) {
  const rep = readReport(meta.id);
  const row = { ...meta, tests: null, failedTests: [], perf: null, inputToOrbit: null };
  if (!rep) return { ...row, error: 'no Playwright JSON report (see the run log)' };
  const st = rep.stats ?? {};
  row.tests = {
    passed: st.expected ?? 0,
    failed: st.unexpected ?? 0,
    flaky: st.flaky ?? 0,
    skipped: st.skipped ?? 0,
  };
  for (const s of rep.suites ?? [])
    for (const { title, file, t } of tests(s)) {
      const res = t.results ?? [];
      const anns = [...(t.annotations ?? []), ...res.flatMap((r) => r.annotations ?? [])];
      const out = res.flatMap((r) => (r.stdout ?? []).map((o) => o.text ?? ''));
      if (
        t.status === 'unexpected' ||
        res.some((r) => r.status === 'failed' || r.status === 'timedOut')
      )
        row.failedTests.push({
          file,
          title,
          error: (res.find((r) => r.error)?.error?.message ?? '').split('\n')[0].slice(0, 300),
        });
      const perfAnn = anns.find((a) => a.type === 'interactive performance');
      const perfOut = out.join('').match(/\[perf\] (\{.*\})/);
      if (perfAnn || perfOut) row.perf = JSON.parse(perfAnn ? perfAnn.description : perfOut[1]);
      const io = anns.find((a) => a.type === 'input→orbit ms');
      if (io) {
        const v = io.description
          .split(',')
          .map(Number)
          .sort((a, b) => a - b);
        row.inputToOrbit = { p95: v[Math.ceil(0.95 * v.length) - 1], max: v.at(-1), runs: v };
      }
    }
  if (row.perf && row.browser === 'chromium') {
    const p = row.perf;
    const software = /SwiftShader|llvmpipe|softpipe|software/i.test(p.renderer ?? '');
    const checks = {
      gpu: !software,
      tests: row.tests.failed === 0,
      fps: p.fps >= CLASS_A.fps,
      p95Frame: p.frameIntervalMs.p95 <= CLASS_A.p95FrameMs,
      inp: p.inputLatencyMs.worst <= CLASS_A.inpMs,
      inputToOrbit: row.inputToOrbit ? row.inputToOrbit.p95 <= CLASS_A.inputToOrbitP95Ms : false,
      longTasks: p.longTasks.count <= CLASS_A.longTasks,
      blocking: p.longTasks.blockingMs / PLAYBACK_WINDOW_MS <= CLASS_A.blockingShare,
    };
    row.classA = { checks, pass: Object.values(checks).every(Boolean) };
  } else if (row.browser === 'chromium') {
    row.classA = { checks: { perfReport: false }, pass: false };
  }
  return row;
}

function parseLighthouse(meta) {
  const dir = join(runsDir, `lighthouse-${meta.variant}`);
  const row = { ...meta, assertionsPassed: meta.exit === 0, runs: [] };
  const man = join(dir, 'manifest.json');
  if (!existsSync(man)) return { ...row, error: 'no Lighthouse manifest (see the log)' };
  for (const m of JSON.parse(readFileSync(man, 'utf8'))) {
    const f = join(dir, m.jsonPath.split('/').pop());
    if (!existsSync(f)) continue;
    const lhr = JSON.parse(readFileSync(f, 'utf8'));
    row.runs.push({
      fcpMs: Math.round(lhr.audits['first-contentful-paint'].numericValue),
      lcpMs: Math.round(lhr.audits['largest-contentful-paint'].numericValue),
      cls: +lhr.audits['cumulative-layout-shift'].numericValue.toFixed(4),
      performance: lhr.categories.performance.score,
      accessibility: lhr.categories.accessibility.score,
    });
  }
  return row;
}

const rows = index.map((m) => (m.browser === 'lighthouse' ? parseLighthouse(m) : parseRun(m)));
const chromium = rows.filter((r) => r.browser === 'chromium');
const med = (a) => {
  const s = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
};
const agg = (list) => ({
  runs: list.length,
  allPass: list.every((r) => r.classA?.pass),
  failedRuns: list.filter((r) => !r.classA?.pass).map((r) => r.id),
  fpsMedian: med(list.map((r) => r.perf?.fps)),
  p95FrameMedian: med(list.map((r) => r.perf?.frameIntervalMs.p95)),
  inpMedian: med(list.map((r) => r.perf?.inputLatencyMs.worst)),
  inpMax: Math.max(...list.map((r) => r.perf?.inputLatencyMs.worst ?? Infinity)),
  inputToOrbitP95Median: med(list.map((r) => r.inputToOrbit?.p95)),
  longTasksTotal: list.reduce((a, r) => a + (r.perf?.longTasks.count ?? 0), 0),
});
const groups = {};
for (const v of ['A', 'B'])
  for (const ph of ['cold', 'warm', 'all'])
    groups[`${v}-${ph}`] = agg(
      chromium.filter((r) => r.variant === v && (ph === 'all' || r.phase === ph)),
    );
const others = rows.filter((r) => r.browser === 'firefox' || r.browser === 'webkit');
const lighthouse = rows.filter((r) => r.browser === 'lighthouse');

const results = { environment: env, classA: CLASS_A, groups, runs: rows };
writeFileSync(join(OUT, 'results.json'), JSON.stringify(results, null, 2));

// ---- summary.md ---------------------------------------------------------------------------
const f = (x, d = 1) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(d));
const name = { A: 'WA-6A', B: 'WA-6B' };
let md = `# WA-6 hardware validation\n\n`;
md += `${env.cpu} · ${env.machine} · macOS ${env.macOS} · ${env.memoryGB} GB · ${env.power}, Low Power Mode ${env.lowPowerMode} · Node ${env.node} · ${env.date}\n\n`;
md += `WA-6A ${env.A.sha.slice(0, 7)} · WA-6B ${env.B.sha.slice(0, 7)} · ${env.runsPerBuild} Chromium runs per build, alternating; run 1 of each build is cold (first run after a fresh build), the rest warm. No retries.\n\n`;
md += `Renderer: ${[...new Set(chromium.map((r) => r.perf?.renderer).filter(Boolean))].join('; ') || '—'}\n\n`;
md += `## Chromium runs (class A: fps ≥ ${CLASS_A.fps}, p95 frame ≤ ${CLASS_A.p95FrameMs} ms, INP ≤ ${CLASS_A.inpMs} ms, input→orbit p95 ≤ ${CLASS_A.inputToOrbitP95Ms} ms, no long tasks)\n\n`;
md += `| Run | Order | Phase | Tests | FPS | p50 / p95 / max frame ms | Long tasks | Worst input ms | Worst interaction (delay / handler / paint ms, at ms) | Earth texture (before → after; downloads at ms) | Input→orbit p95 ms | Class A |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
chromium.forEach((r, i) => {
  const p = r.perf;
  const w = p?.inputLatencyMs.worstInteraction;
  const tex = p?.earthTexture
    ? `${p.earthTexture.beforeInteractions} → ${p.earthTexture.after}; ${p.earthTexture.downloads.map((d) => `${d.file} ${d.startMs}…${d.endMs}`).join(', ')}`
    : '—';
  const failed = Object.entries(r.classA?.checks ?? {})
    .filter(([, ok]) => !ok)
    .map(([k]) => k);
  md += `| ${name[r.variant]} ${r.run} | ${i + 1} | ${r.phase} | ${r.tests ? `${r.tests.passed}/${r.tests.passed + r.tests.failed}${r.tests.skipped ? ` (+${r.tests.skipped} skipped)` : ''}` : r.error} | ${f(p?.fps, 2)} | ${p ? `${f(p.frameIntervalMs.p50)} / ${f(p.frameIntervalMs.p95)} / ${f(p.frameIntervalMs.max)}` : '—'} | ${p ? `${p.longTasks.count} (${p.longTasks.blockingMs} ms)` : '—'} | ${f(p?.inputLatencyMs.worst, 0)} | ${w ? `${w.event} on "${w.target}" (${w.inputDelay} / ${w.processing} / ${w.presentation}, at ${w.atMs})` : '—'} | ${tex} | ${f(r.inputToOrbit?.p95, 0)} | ${r.classA?.pass ? 'pass' : `**fail: ${failed.join(', ')}**`} |\n`;
});
md += `\n## Cold vs warm\n\n| Build | Phase | Runs | All class A | FPS (median) | p95 frame (median) | Worst input median / max | Input→orbit p95 (median) | Long tasks |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const v of ['A', 'B'])
  for (const ph of ['cold', 'warm', 'all']) {
    const g = groups[`${v}-${ph}`];
    md += `| ${name[v]} | ${ph} | ${g.runs} | ${g.runs === 0 ? '—' : g.allPass ? 'yes' : `**no** (${g.failedRuns.join(', ')})`} | ${f(g.fpsMedian, 2)} | ${f(g.p95FrameMedian)} | ${f(g.inpMedian, 0)} / ${f(g.inpMax, 0)} | ${f(g.inputToOrbitP95Median, 0)} | ${g.longTasksTotal} |\n`;
  }
md += `\n## Firefox and WebKit on the hardware (whole e2e suite, once per build)\n\n| Build | Browser | Passed | Failed | Skipped | Failures |\n|---|---|---|---|---|---|\n`;
for (const r of others)
  md += `| ${name[r.variant]} | ${r.browser} | ${r.tests?.passed ?? '—'} | ${r.tests?.failed ?? '—'} | ${r.tests?.skipped ?? '—'} | ${r.failedTests.map((t) => `${t.title}: ${t.error}`).join('<br>') || (r.error ?? '')} |\n`;
md += `\nSkipped tests in these browsers are usually the WebGL 2 checks (render.spec skips with a reason when the browser has none) and perf.spec (Chromium only): see the logs.\n`;
md += `\n## Lighthouse startup gates (3 runs per build; FCP ≤ 1.8 s, LCP ≤ 2.5 s, CLS ≤ 0.1, accessibility 100)\n\n| Build | Assertions | FCP ms | LCP ms | CLS | Performance | Accessibility |\n|---|---|---|---|---|---|---|\n`;
for (const r of lighthouse)
  md += `| ${name[r.variant]} | ${r.assertionsPassed ? 'pass' : '**fail**'} | ${r.runs.map((x) => x.fcpMs).join(', ')} | ${r.runs.map((x) => x.lcpMs).join(', ')} | ${r.runs.map((x) => x.cls).join(', ')} | ${r.runs.map((x) => x.performance).join(', ')} | ${r.runs.map((x) => x.accessibility).join(', ')} |\n`;
const failures = rows.flatMap((r) =>
  (r.failedTests ?? []).map((t) => `- ${r.id}: ${t.file} › ${t.title}: ${t.error}`),
);
md += `\n## Failed tests (kept, not retried)\n\n${failures.join('\n') || 'None.'}\n`;
writeFileSync(join(OUT, 'summary.md'), md);
console.log(md);
console.log(`Wrote ${join(OUT, 'results.json')} and ${join(OUT, 'summary.md')}`);
