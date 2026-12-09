# WA-6: investigation of the three remaining heap overruns, 2026-12-05

Owner-approved, final and time-boxed to 60 minutes; started 12:25:56, last measurement 12:39:08 (`time-record.log`). **Investigation only: nothing here is implemented. No memory exception; the 250 MB budget is unchanged and not met.**

Combined build (local merge `f0700e8`, `build-record.log`): `main` at `8a95d43` (with #18) plus #19 `b8853f4`, #20 `ab72db5`, #21 `6494b73`, #23 `155e1e1`, #22 `bca4f5c`, #24 `89e1205`. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal). Same metric as before (V8 used heap plus array buffers, main thread plus worker, no forced collection). One machine, one browser.

## Where the memory comes from

Allocation sampling that includes objects later collected, on an unminified build (`alloc-*.json`; MB allocated over the whole scenario, not held at once):

| Scenario | Main thread | Worker |
|---|---|---|
| Inputs during 3 exports | `runCsv` text: about 1,190 of 1,348 MB, about 400 MB per step-cap export | decimation, propagation, diagnostics |
| 10,800 revolutions, inputs during 3 exports | `runCsv` about 1,200; **altitude strip** tick list about 500 (its envelope another 150) plus 220 of DOM updates | decimation |
| 10,800 revolutions, 40 rapid inputs | altitude strip about 520 plus 214 of DOM updates | decimation, propagation: about 6,900, nearly all short-lived |

- The altitude strip keeps **one SVG line per revolution** (9,435 on screen at this size) and creates the list again on every playback frame.
- Live after forced collection: main heap 8–17 MB, buffers 56–59 MB, worker about 0. The excess is uncollected garbage, not retention.

## Candidate corrections, measured (scratch builds, `var.py.txt`)

**These sessions are shorter than the acceptance sessions, and the figures are not comparable with `../final-2026-12-05/`.** In the maximum-size session (`m6.mjs.txt`) the inputs-during-exports phase runs first, on a fresh page; in the acceptance script it runs sixth, after five other phases. The 10,800-revolution session (`m6-revs.mjs.txt`) drops the 20-run phase that came first. **In this shortened maximum-size session the base build never exceeded 250 MB (191, 207, 245), so that overrun was not reproduced here.** The two 10,800-revolution overruns were (289; 320).

Peak MB. "Base" is the combined build.

| Variant | Inputs during exports (1×10⁶, dt 1) | CSV export alone | 10,800 rev: inputs during exports | 10,800 rev: rapid inputs |
|---|---|---|---|---|
| Base, 3 sessions | 191–245 | 166–201 | 223–289 | 224–320 |
| Rows encoded into a reused byte buffer, 3 | **293–322 (worse)** | 190–236 | 252–292 | 227–316 |
| Tick lines built once per run, 3 | 180–236 | 165–166 | 234–298 | 244–314 |
| Both, 3 | 230–318 (worse) | 217–250 | 224–293 | 226–247 |
| **CSV chunks of 1,000 rows instead of 20,000, 5** | **153–172** | **155–161** | **185–200** | **222–229** |
| 1,000-row chunks and tick lines, 5 (2 for the first two columns) | 156–174 | 155–157 | 181–195 | 217–223 |

With 1,000-row chunks every shortened session stayed under 250 MB, with lower peaks than the base in the same protocol (safe figures at most 211 MB on 10,800 revolutions). That is a measured reduction, **not a demonstration that any overrun is fixed**. The rapid-input figures improve although that phase exports nothing; the likely reason is that it follows the export phase and inherits its garbage, but this is a **hypothesis**: the phase was not measured on its own.

Export time at the step cap: 478–489 ms against 451–482 ms for the base. Click latency 32 ms in the three base sessions, 32–48 ms with 1,000-row chunks. The step-cap CSV has the same SHA-256 and size (81,585,696 bytes) in every variant. Held inputs ran in every cycle.

## Proposal (the smallest responsible correction)

**One constant: `ROWS_PER_CHUNK` in `sim/csv.ts`, 20,000 → 1,000** (after #22 merges). Output is unchanged by construction. The unit test that counts one pause per 20,000 rows would count one per 1,000: the same assertion at the new chunk size. No change to the strip is proposed: alone it did not move the peaks, and it added little to the chunk change.

Acceptance before calling the budget met: on the combined build, all scenarios of `../final-2026-12-05/` (not only the three) within 250 MB in every one of at least five sessions; CSV hashes unchanged; then class D hardware.

Not measured: the other eight scenarios with this change; Safari or Firefox (1,001 Blob parts and tasks are untried there); slower devices, where 1,000 tasks add more export time; the CSV of other runs.

## Files

`results6.jsonl` (all variant sessions), `summary.txt`, `alloc-*.json`, scripts as `.txt`.

## Status update (2026-12-09): what has been superseded

Everything above is the record of 2026-12-05 and is unchanged. Later merged work changes how it should be read:

- **The proposal was adopted.** `ROWS_PER_CHUNK` 20,000 → 1,000 was owner-approved on 2026-12-06 and merged in #30; its acceptance run is `../csv-chunk-2026-12-06/` (all scenarios, 5 to 6 sessions each, every kept session under 250 MB; peaks at most 240 MB; CSV hashes unchanged). "Nothing here is implemented" and "not met" describe 2026-12-05, not the current build. The shortened-session figures above are still not comparable with the acceptance sessions, as stated above.
- **The Cross-Origin-Opener-Policy header was removed** (ADR-0006 amendment 4a, #41). Chromium memory before and after, same build, interleaved: peaks at most 231 MB before and 227 MB after, no consistent difference detected (`../coop-removal-2026-12-09/`).
- **Still true, still unmeasured:** the altitude-strip finding (one SVG line per revolution, rebuilt per frame) was not changed; the other proposal caveats (Safari, Firefox, slower devices, class D hardware) remain open. This branch carries no code.

