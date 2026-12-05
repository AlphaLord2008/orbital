# WA-6: investigation of the three remaining heap overruns, 2026-12-05

Owner-approved, final and time-boxed to 60 minutes; the measurements took about 15 (12:25–12:40). **Investigation only: nothing here is implemented. No memory exception; the 250 MB budget is unchanged and, on `main` plus the open pull requests, still missed.**

Combined build: `main` at `bf828cb` with the heads of #19–#24 merged locally. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal). Same metric as before (V8 used heap plus array buffers, main thread plus worker, no forced collection). One machine, one browser.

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

Peak MB. "Base" is the combined build.

| Variant | Inputs during exports (1×10⁶, dt 1) | CSV export alone | 10,800 rev: inputs during exports | 10,800 rev: rapid inputs |
|---|---|---|---|---|
| Base, 3 sessions | 191–245 (earlier: 188–260, over in 2 of 6) | 166–201 | 223–289 | 224–320 |
| Rows encoded into a reused byte buffer, 3 | **293–322 (worse)** | 190–236 | 252–292 | 227–316 |
| Tick lines built once per run, 3 | 180–236 | 165–166 | 234–298 | 244–314 |
| Both, 3 | 230–318 (worse) | 217–250 | 224–293 | 226–247 |
| **CSV chunks of 1,000 rows instead of 20,000, 5** | **153–172** | **155–161** | **185–200** | **222–229** |
| 1,000-row chunks and tick lines, 5 (2 for the first two columns) | 156–174 | 155–157 | 181–195 | 217–223 |

With 1,000-row chunks every session of the three scenarios was within 250 MB (safe figures at most 211 MB on 10,800 revolutions). The rapid-input scenario improves although it exports nothing: in this session order it follows the export scenario and inherits its garbage. It was **not** measured on its own.

Export time at the step cap: 478–488 ms against 451–482 ms; click latency 32–48 ms either way; the step-cap CSV has the same SHA-256 and size (81,585,696 bytes) in every variant. Held inputs ran in every cycle.

## Proposal (the smallest responsible correction)

**One constant: `ROWS_PER_CHUNK` in `sim/csv.ts`, 20,000 → 1,000** (after #22 merges). Output is unchanged by construction. The unit test that counts one pause per 20,000 rows would count one per 1,000: the same assertion at the new chunk size. No change to the strip is proposed: alone it did not move the peaks, and it added little to the chunk change.

Acceptance before calling the budget met: on the combined build, all scenarios of `../final-2026-12-05/` (not only the three) within 250 MB in every one of at least five sessions; CSV hashes unchanged; then class D hardware.

Not measured: the other eight scenarios with this change; Safari or Firefox (1,001 Blob parts and tasks are untried there); slower devices, where 1,000 tasks add more export time; the CSV of other runs.

## Files

`results6.jsonl` (all variant sessions), `summary.txt`, `alloc-*.json`, scripts as `.txt`.
