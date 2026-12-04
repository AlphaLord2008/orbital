# WA-6 memory and font investigation, 2026-12-03

Investigation only; no repository source changed. App built from `main` at `45d9854`; variants were built in a throwaway worktree. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal), local server. **One machine and one browser: not evidence for any other device class.**

**Metric (EX-9 ruling).** V8 used heap plus array-buffer backing stores, main thread plus worker, in decimal MB, sampled over the DevTools protocol without forced garbage collection (p95 sample gap 5–10 ms; up to 486 ms while CSV export blocks the main thread, so that peak may be understated). A transferred buffer is counted by one side only (`transfer-check.mjs.txt`, output in `transfer-check.log`: 40 MB moved from worker to main, sum unchanged). GPU memory and the embedder heap are excluded.

## Peak at 1,000,000 steps, range over 3 sessions (limit 250 MB)

| Variant (cache limit) | 30 new runs, 0.4 s apart | 30 new runs, no pause | Alternating two inputs | CSV export | After forced GC (information only) |
|---|---|---|---|---|---|
| 160 MiB (current) | 429–451 | 519–520 | 414–518 | 620–627 | 182 |
| 110 MiB | 360–488 | 518–524 | 413–435 | 574–631 | 129 |
| 60 MiB | 411–452 | 466–471 | 416–421 | 527–537 | 76 |
| 0 | 376–381 | 467–470 | 406–455 | 515–537 | 76 |
| 110 MiB + release after 1 s | 356–358 | 593–616 | 498–571 | 573–637 | 129 |
| 110 MiB + release after 1 s + temporaries + CSV | 336–403 | 540–547 | 431–507 | 196–372 | 129 |
| 60 MiB + release after 1 s + temporaries + CSV | 312–333 | 446–494 | 385–415 | 188–209 | 76 |
| 60 MiB + release after 2 frames + temporaries + CSV | 262–304 | 264–288 | 239–262 | 159–163 | 76 |

"Release": detach an evicted result's buffers (`ArrayBuffer.transfer(0)`). "Temporaries": detach the two `Float64Array`s in `runDiagnostics` after use. "CSV": wrap each text chunk in a `Blob` as it is made. The exact edits are `variants.py.txt` and `releaseall.py.txt`; the two-frame release replaces the 1 s timer with two `requestAnimationFrame`s.

## Responsiveness and output

- Normal runs (about 55,000 steps): fresh-run p95 18–21 ms in every variant; peak 67–175 MB (one session each).
- Step-cap fresh-run p95: 197–226 ms current; 207–251 ms in the two-frame variant.
- Alternating two step-cap inputs: cache hits at 160 and 110 MiB; none at 60 MiB or 0.
- CSV of the ISS 10-orbit run: identical SHA-256 prefix in every variant in `ordinary` sessions. Step-cap CSV, diagnostics values, unit tests, conformance and e2e were **not** run on the variants.
- No page errors. A detached typed array reads as empty without throwing, so this does **not** show that releasing is safe.

## Fonts (current build, bytes of WOFF2 loaded)

| State | Bytes |
|---|---|
| Explore, cold load (desktop and phone) | 145,808 |
| Analyze link, cold load, desktop | 151,040 |
| Highest in the app after any visited interaction (Evidence tab or presentation) | 185,704 |
| Methodology page, cold load | 120,928 |

This corrects the 2026-12-03 audit, whose highest figure (175,328) did not include the Evidence tab or presentation mode.

## Failed and abandoned runs

- First matrix: all `ordinary` sessions failed (`first-run-errors.txt`).
- First attempt at `transfer-check.mjs` served the page with the production headers; the CSP blocked its test worker and the script hung until stopped. It was rerun from a plain server.

`measure-script-check.log` is a later check that `../memory-measure.mjs` runs, against a local build of the proposed fix; not device evidence.

## Files

`results*.jsonl` raw sessions (`results` the first large matrix; `results2` later variants and ordinary runs; `results3` two-frame release). In the first matrix every `ordinary` session failed because the script reloaded the page and lost the worker (`first-run-errors.txt`); they were rerun. Scripts are saved as `.txt` with local paths replaced.
