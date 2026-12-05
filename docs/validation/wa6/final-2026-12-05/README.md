# WA-6: final measurements on the combined build, 2026-12-05

**Combined build (local, never pushed):** `main` + #18 `c645845`, #19 `f17a30b`, #20 `ab72db5`, #21 `6494b73`, #23 `d8e6354`, #22 `681a483`, #24 `89e1205`, merged in that order without conflicts. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal), local server. **One machine and one browser: not evidence for classes B–D, Safari or Firefox. No memory exception is approved.** Supersedes the figures in `../final-2026-12-03/`.

## Peak memory at 1,000,000 steps [MB], limit 250, five sessions each

Main thread plus worker, V8 used heap plus array buffers, decimal MB, no forced collection. "Safe" cannot count a buffer in transit twice. `main` figures: `../memory-fix-2026-12-03/` on the branch of #20.

| Scenario | `main` | Combined | Safe | Sessions over 250 |
|---|---|---|---|---|
| 30 new runs, 0.4 s apart | 408–471 | 150–173 | 148–173 | 0 |
| 30 new runs, no pause | 519 | 158–163 | 156–163 | 0 |
| Alternating two inputs | 402–520 | 158–175 | 156–175 | 0 |
| New input every 80 ms, 40 inputs | 442–523 | 166–170 | 164–169 | 0 |
| Analyze, playing, 20 runs | 416–515 | 159–183 | 157–183 | 0 |
| CSV export clicked while a run is computing, 5 times | — | 196–207 | 193–198 | 0 |
| CSV export alone | 621–658 | 162–171 | 162–171 | 0 |
| **Inputs during 5 CSV exports in a row** (held) | — | **188–260** | **188–260** | **1** (2 of 6 counting the earlier trial session, 252 MB) |
| About 10,800 revolutions, 20 runs | 631–648 | 220–239 | 200–221 | 0 |
| **About 10,800 revolutions, inputs during 5 exports** | — | **278–303** | **263–303** | **5** |
| **About 10,800 revolutions, new input every 80 ms** | — | **221–297** | **207–284** | **3** (3 by the safe figure) |

Ordinary runs, one session: peak 88 MB (`main` 169).

At the worst samples of the export scenarios the main-thread **JavaScript heap** is 202–219 MB, against 55–60 MB of array buffers: text and other objects not yet collected, not run buffers. For the rapid-input case on 10,800 revolutions it is 132 MB of main heap plus about 100 MB in the worker and 58 MB of buffers. The causes inside those heaps were **not** broken down.

## Held inputs

Every session checked that the last inputs asked for ended on screen: 5 of 5 cycles in each of 5 sessions for inputs during exports (ordinary and 10,800 revolutions), and 5 of 5 for exports clicked while computing.

## Responsiveness and equivalence

| Measure | `main` | Combined |
|---|---|---|
| CSV download click at the step cap | 448–472 ms | 32–48 ms, no long task |
| Whole export at the step cap | | 412–475 ms (new runs wait this long) |
| CSV at the step cap, 81,585,696 bytes; ISS; impact | | identical SHA-256 |
| Step-cap input → result p95 | | 191–268 ms; 196–204 ms with 10,800 revolutions |
| Normal input → orbit p95, GPU, 3 runs | 19–20 ms | 19–21 ms |
| Worst input, `perf.spec`, GPU | 48–64 ms | 48 ms |
| Frame rate / p95 interval | 60.0 fps / 16.7–16.8 ms | 60.0 fps / 16.7–16.8 ms |

Lighthouse (3 runs): FCP 0.28 s; LCP 1.46–1.47 s; CLS 0.018; accessibility 100; performance 0.95–0.96.

## Checks (`all-checks.log`)

Format, lint, typecheck, unit 268/268, mutation, engine boundary, build, size (JS 257.81 KB, CSS 14.61 KB), browser conformance 504/504 in three browsers, Python 278, registered v0.1.1 cases 6/6, and three full e2e runs in three browsers: 125 passed, 4 skipped each. **Thin margin:** the Chromium near-escape smoke test took 20.2, 21.7 and 26.2 s of its 30 s limit.

## Fonts against EX-7 (bytes)

| View | Cold / ceiling | After interaction / ceiling |
|---|---|---|
| Explore (desktop and phone, Data view included) | 145,808 / 146,000 | 185,704 / 186,000 |
| Analyze | 151,040 / 152,000 | 185,704 / 186,000 |
| Methodology (3 sizes) | 120,928 / 121,000 | 120,928 / 121,000 (approved 2026-12-04, supported) |

One scripted step (preset V0 in one walk) did not run because of an ambiguous selector.

## The colour-contrast failures: a mechanism reproduced (`fade.log`)

With the entrance fades (150–200 ms) held 40 ms in, axe reports `color-contrast` on the tier badge on the Explore page, and on eight Analyze drawer nodes, in both Chromium and WebKit. Once the fades finish: no violations.

| Failure | What matches | What is established |
|---|---|---|
| Local, **`main`** build, Chromium, smoke axe test (`perf-all.log` "main run 3"; detail in `main-run-3-axe-failure.md`) | One failing node, `.orb-tier__id`, part of the tier badge; contrast 3.91 measured against its text shadow | **Consistent with** a scan during the fade (that test scans straight after navigation, with no wait), but that reading was **not reproduced**: the held scan reports the badge text against the background (2.41 and 1.7) |
| CI, WebKit, #21, **journey** axe test | Same eight elements as the held scan | **Trigger not established.** That test already waits until no animation is running before it scans, and why it scanned mid-fade, if it did, is not shown. It stays **open** |

No test was changed. The WebKit `page.goto` hang (`../final-2026-12-03/`) also stays **unexplained**; neither recurred on CI for the heads of 2026-12-05.

## Files

`results-all.jsonl` (11 sessions), `trial.jsonl` (one earlier session of the same build: 252 MB in the export-with-inputs scenario), `fonts.json`, `methodology-fonts.log`, `fade.log`, logs, `export-notice.jpg`, scripts as `.txt`.
