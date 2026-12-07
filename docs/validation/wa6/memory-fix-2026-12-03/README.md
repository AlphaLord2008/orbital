# WA-6 memory optimization: measurements, 2026-12-03

**The §6.2 heap budget (≤ 250 MB at the step cap) is still missed in two scenarios. No exception is approved.**

Build `c23673f` (the change) against `main` at `45d9854`. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal), local server, other applications running (load average about 3 to 8). **One machine and one browser: not evidence for classes B–D, Safari or Firefox.**

Metric (ruling 2026-12-03): V8 used heap plus array-buffer backing stores, main thread plus worker, decimal MB, peak without forced garbage collection, sampled over the DevTools protocol. "Safe" takes the smallest neighbouring worker reading, so a buffer in transit cannot be counted twice. The investigation behind the change is in `../memory-2026-12-03/` (pull request #19).

## What changed

- Run buffers are freed when their last reader lets go (`web/apps/web/src/sim/lifetime.ts`): cache, delivery to the UI until a newer run is committed, or an explicit hold (the 3D scene). The main readers (sample readouts, scene geometry and frames, altitude envelope, CSV) throw on a released result; other reads rely on the ownership rules.
- Result cache 160 → 60 MiB.
- The worker frees two temporary `Float64Array`s (16 MB at the step cap).
- CSV chunks go into Blobs as they are made.
- The altitude strip and Fig. 2 no longer build an altitude array (8 MB per run): the range comes from the worker's diagnostics and the envelope is read from the samples.

Physics, engine, tolerances, fixtures and acceptance thresholds: unchanged.

## Peak memory at 1,000,000 steps [MB], limit 250

| Scenario | `main` (3 sessions) | Change (5 sessions) | Change, safe | Verdict |
|---|---|---|---|---|
| 30 new runs, 0.4 s apart | 408–471 | 192–207 | 192–206 | within |
| 30 new runs, no pause | 519 | 206–219 | 204–218 | within |
| Alternating two inputs | 402–520 | 178–208 | 174–208 | within |
| Analyze, playing, 20 runs | 416–515 | 185–198 | 183–198 | within |
| CSV export | 621–658 | 136–156 | 136–156 | within |
| New input every 80 ms, 40 inputs | 442–523 | **249–270** | **239–260** | **missed** |
| Time step 60 s (about 10,800 revolutions), 20 runs (3 sessions each) | 631–648 | **457–522** | **457–506** | **missed** |

One earlier trial session of the change (`smoke.jsonl`) gave 273 MB for the superseded-input scenario.

Ordinary runs (about 55,000 steps, one session): peak 169 → 86 MB. The smaller cache holds fewer of them: going back to the first 10 of 40 runs was 10 cache hits on `main` and 0 with the change (recomputed, p95 18 ms).

The CSV figure falls partly because the file, about 82 MB at the step cap, now sits in Blob storage, which the ruled metric does not count: it is moved out of the measured memory, not freed.

## Why the two scenarios miss

- **Superseded inputs.** The abandoned trajectory's arrays (about 40 MB each) live inside the engine's `propagateChunks` generator, which the worker cannot reach, so they wait for garbage collection (worker array buffers up to 132 MB at the worst sample). A candidate fix is for the generator to free them when it is closed early; that edits `@orbital/engine` and was **not made or measured**.
- **Many revolutions.** Per result, the scene builds forward and reversed geometry for every revolution: 1,010,769 vertices and about 28 MB of copies at 10,769 revolutions (`scene-alloc.log`; 5.2 MB at 181 revolutions), before the line library's own buffers, and 10,769 separate index buffers. Main-thread heap reaches about 100 MB. Closing this means changing how the scene builds per-revolution geometry. **Not attempted:** stopped for the owner's decision.

## Output equivalence

| Export | Result |
|---|---|
| CSV, 1,000,000 steps (81,585,696 bytes) | identical SHA-256 on `main` and the change |
| CSV, ISS 10 orbits | identical SHA-256 prefix |
| CSV, impact run (142,463 bytes) | identical SHA-256 |
| CSV against a plain string export, runs with impact and coarse step, and chunk boundaries | byte-identical (`sim/csv.test.ts`) |
| Altitude strip and figure SVG paths and text, 6 scenarios × Explore and Analyze | 12/12 identical (`strip-equal.log`) |
| Altitude range from diagnostics against every sample | exactly equal (`ui/strip.test.ts`) |

## Responsiveness

| Measure | `main` | Change |
|---|---|---|
| CSV download click at the step cap (event duration) | 448–472 ms | 296–312 ms |
| CSV download click, ordinary run | 48 ms | 48 ms |
| Input → orbit, normal, p95, GPU, 3 runs | 19–20 ms | 19–21 ms |
| Worst input latency, `perf.spec`, GPU, 3 runs | 48–64 ms | 48 ms |
| Frame rate / p95 interval, GPU | 60.0 fps / 16.7 ms | 60.0 fps / 16.8 ms |
| Step-cap input → result p95, paced runs | 216–243 ms | 221–237 ms |
| Step-cap, alternating two inputs, p95 of recomputed runs | 202–211 ms | 213–237 ms |

- **CSV export at the step cap still exceeds the 200 ms input budget** (§6.3.5), as it did before. Making it asynchronous is outside this change.
- Switching back to a previous step-cap run now recomputes it (about 0.2 s here) instead of coming from the cache.
- Lighthouse on `6256475`, 3 runs: FCP 1.09, 0.28, 0.28 s; LCP 1.46–1.47 s; CLS 0.018; accessibility 100; performance 0.93–0.95.

## Checks

At `c23673f` plus a test-only commit (`6256475`):

- Format, lint, typecheck, engine boundary, build: pass. Size: JS 257.05 KB (+0.87), CSS 14.54 KB.
- Unit tests 241/241; mutation M1–M7 caught.
- Browser conformance, Chromium, Firefox and WebKit: 471/471 (at `c23673f`).
- E2E, three browsers: 89 passed, 4 skipped (Chromium-only APIs), at `c23673f`.
- Deliberate bugs in the ownership rule (ignoring the screen, a holder, the cache, or late results) each fail unit tests (`ownership-deliberate-bugs.log`).
- After review, two small changes (a repeated delivery is not recorded twice; the scene takes its hold after preparing) plus one test: format, lint, typecheck, 242/242 unit tests, mutation, boundary, build, size (JS 257.08 KB) and e2e (89 passed, 4 skipped) pass. Memory, latency and conformance were **not** rerun on that commit.

The unit tests are the guarantee against early release; the browser tests in `e2e/memory.spec.ts` exercise the real app but would not catch every ordering mistake.

## Failed and abandoned runs

- First e2e run: the new large-run test failed in all three browsers because its selector matched two Altitude fields in Analyze. Test fixed.
- First lint and typecheck runs failed on an unused import and four lambda styles. Fixed.
- A first measurement matrix was stopped within seconds, before any session finished, on spotting the same selector problem in the sampler; its empty logs were overwritten.

## Trial merge with the dialog race fix (#18), and one intermittent failure

The only conflict is in the import lines of `Dialogs.tsx`. The first full e2e run of a temporary merge of `b3ff55b` with `c645845` had **1 failure** (Chromium, `smoke.spec.ts` near-escape test), 97 passed, 4 skipped (`merge-check-with-pr18.log`); its error output was not captured. A rerun of the same merge passed (98 passed). Timing afterwards (`intermittent-test-timing.log`): alone, 6.1 s on `main` and 6.2 s on the merge; in the full Chromium suite, 9.5–10.8 s on `main` and 11.2–14.7 s on the merge, all passing, with a 30 s limit and load averages of 6–35 from other activity. One earlier run of the change took 23.0 s. A timeout under load, made more likely by the new large-run tests, fits these figures but is **not proven**. No timeout was changed.

## CI on `6926564` and the second local failure; correction to the section above

CI run 47252347203: 8/10 jobs passed.

- **Firefox:** the new large-run test failed because it required the 3D view; CI's headless Firefox has no WebGL 2. Test defect. It now requires the view only where WebGL 2 exists and annotates the run otherwise, so **CI Firefox does not exercise the scene's hold**.
- **WebKit:** the existing CSV export test (`journeys.spec.ts`) timed out in `page.goto`; the trace shows the document request never got a response, so no code from this change had run in that page. **Cause not established.**
- **Local:** a further full run failed the near-escape smoke test again. Its snapshot showed a healthy page at the last step: the whole test had run past 30 s.

**Correction.** The load averages of 6–35 quoted above were mostly produced by the Playwright suite itself, not by other activity. The new tests drew a playing 3D view in software alongside the other tests. The two that do not test playback now run paused, and the first was split in two (every assertion kept, no timeout changed). Then five full Chromium runs passed, with the near-escape test at 9.8–10.3 s (`main`: 9.5–10.8 s) (`after-test-change-timing.log`). That the new tests caused both near-escape failures fits all of this; the first failure's output was never captured.

## Notes from the re-review

- The deliberate bugs in `ownership-deliberate-bugs.log` were run on the tree committed as `b3ff55b`, one at a time: `sweep` ignoring delivered results; ignoring holds; ignoring the cache; and the client not discarding a superseded result.
- The repeated-delivery test characterises behaviour that already held; it is not a regression test.
- After the split, the Data view and CSV assertions run on a first computation after one release, paused. The recomputed run in the first test is now also checked for numeric readouts.

## CI on `bf6d6cc` (after merging #18): one timeout

Run 47262127778, 9/10 jobs passed. The large-run test exceeded 30 s on CI Chromium (31.2 s; 23.4 s on `d640edf`), and the near-escape test took 27.6 s. Software rendering of large playing runs is the cost. Test change: the memory tests use a 960 × 600 window, and the first test replaces the run twice instead of three times before returning to an evicted input. Every kind of assertion is kept; no timeout changed (`test-timing-after-ci-timeout.log`).

## CI on `af06d6a`

Run 47269465877, 9/10 jobs passed. All browser jobs passed; on CI Chromium the large-run test took 14.1 s and the near-escape test 18.2 s. "Fixtures fresh" failed in `actions/checkout`: the runner could not connect to github.com (three attempts), so no repository step ran.

## Files

`results4.jsonl` (repeated sessions, both builds), `results5.jsonl` (many revolutions), `smoke.jsonl` (trial), `perf-ab.log`, `strip-equal.log`, `scene-alloc.log`; scripts as `.txt` with local paths replaced.
