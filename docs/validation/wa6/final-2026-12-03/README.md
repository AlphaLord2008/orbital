# WA-6: consolidated measurements on the combined build, 2026-12-03

**Combined build (local, never pushed):** `wa6/csv-responsive` at `d59a316` (contains #18 and #20) merged with `wa6/engine-release` at `fe1a670` (#21). Later commits on those branches change browser tests and evidence only. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal), local server. **One machine and one browser: not evidence for classes B–D, Safari or Firefox. No memory exception is approved.**

## Peak memory at 1,000,000 steps [MB], limit 250

Main thread plus worker, V8 used heap plus array buffers, decimal MB, no forced collection. "Safe" cannot count a buffer in transit twice.

| Scenario | `main` | Combined build | Safe | Sessions | Verdict |
|---|---|---|---|---|---|
| 30 new runs, 0.4 s apart | 408–471 | 185–218 | 185–218 | 5 | within |
| 30 new runs, no pause | 519 | 206–238 | 204–238 | 5 | within |
| Alternating two inputs | 402–520 | 182–213 | 182–213 | 5 | within |
| New input every 80 ms, 40 inputs | 442–523 | 172–191 | 169–191 | 5 | within |
| Analyze, playing, 20 runs | 416–515 | 181–208 | 179–208 | 5 | within |
| CSV export alone | 621–658 | 168–219 | 168–219 | 5 | within |
| **CSV export while 5 new runs arrive** | not possible (page blocked) | **217–263** | **217–256** | 5 | **missed in 1 of 5** |
| **Time step 60 s, about 10,800 revolutions** | 631–648 | **488–515** | **470–490** | 3 | **missed** |
| Same, with the scratch scene prototype (not implemented) | — | 217–223 | 205–207 | 3 | see proposal |

Ordinary runs, one session: peak 88 MB (`main` 169). `main` figures are from `docs/validation/wa6/memory-fix-2026-12-03/`, which is on the branch of #20 until that merges.

## Responsiveness and equivalence

| Measure | `main` | Combined build |
|---|---|---|
| CSV download click at the step cap | 448–472 ms | 32 ms, no long task reported (5 sessions) |
| Whole export at the step cap | about the click time | 411–483 ms |
| CSV at the step cap, 81,585,696 bytes | SHA-256 `e8414249…f01343d` | identical hash and size |
| CSV, ISS and impact runs | | identical hashes |
| Normal input → orbit p95, GPU, 3 runs | 16–20 ms | 15–20 ms |
| Worst input, `perf.spec`, GPU | 48 ms | 48 ms |
| Frame rate | 60.0 fps | 60.0 fps |
| Step-cap input → result p95 | | 192–231 ms; 235–302 ms with 10,800 revolutions |

Lighthouse (3 runs): FCP 0.28 s; LCP 1.46–1.47 s; CLS 0.018; accessibility 100; performance 0.95–0.96.

## Checks on the combined build (`integration-checks.log`, `int-timing.log`)

Format, lint, typecheck, unit 256/256, mutation, engine boundary, build, size (JS 257.46 KB), browser conformance 504/504 in three browsers, e2e 104 passed and 4 skipped, Python 278 passed. Three further full Chromium runs 36/36, near-escape test 8.1–9.9 s. In the three-browser run it took 19.9 s on Chromium.

## Fonts (bytes), against the approved EX-7 ceilings

| View | Cold: measured / ceiling | After interaction: measured / ceiling |
|---|---|---|
| Explore | 145,808 / 146,000 | 185,704 / 186,000 |
| Analyze | 151,040 / 152,000 | 185,704 / 186,000 |
| Methodology | 120,928 / 121,000 | 120,928 / not yet approved |

Methodology after scrolling, opening every disclosure, following 11 in-page links and tabbing, at 1280 × 720, 1920 × 1080 and 390 × 844: no further font (`methodology-fonts.log`). One scripted step in the app walk (selecting preset V0) did not run because of an ambiguous selector.

## Found while checking

**The phone layout has no way to open the Data view** (`App.tsx`: only the desktop header opens it). This is the same on `main`. Phones therefore have neither the table that WA-A2 asks for as the text equivalent of the 3D view, nor CSV export.

## CI observations, 2026-12-03 and 12-04

| Run | Branch (head) | Failure | What is known |
|---|---|---|---|
| 47252347203 | #20 (`6926564`) | WebKit: CSV export journey timed out in `page.goto` | Trace: the document request got no response |
| 47270008062 | #19 (`1400edb`) | WebKit: Analyze accessibility journey timed out in `page.goto` | This branch changes documentation only, so the hang does not depend on the product changes |
| 47265621892 | #21 (`fe1a670`) | WebKit: same journey, axe colour contrast on drawer elements at the first scan | No UI change on the branch; 40 local repeats each on `main` and the branch passed |
| 47269465877 | #20 (`af06d6a`) | "Fixtures fresh": checkout could not connect to github.com | Infrastructure; no repository step ran |
| 47262127778 | #20 (`bf6d6cc`) | Chromium: new large-run test over 30 s | Test made cheaper (#20 evidence) |

The causes of the two WebKit behaviours are **not established**. Both are in the existing journey tests. No test, timeout or rule was changed for them.

## Files

`resultsF.jsonl` (combined build), `resultsP.jsonl` and `scene-prototype.patch.txt` (prototype), `fonts-int.json`, logs, a screenshot of the export in progress, and scripts as `.txt`. The final measurement run ended with exit status 143 from its last server shutdown; all nine sessions had completed and its error log was empty.
