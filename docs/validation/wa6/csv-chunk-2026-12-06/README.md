# WA-6: CSV export chunk size 20,000 → 1,000 rows: memory acceptance, 2026-12-06

Owner-approved 2026-12-06. The only code change is `ROWS_PER_CHUNK` in `sim/csv.ts` (reason: `../heap-investigation-2026-12-05/`). Output is the same for any chunk size.

**Build:** local merge of `main` (`bf828cb`) with #20 `3bfcd7c`, #21 `6494b73`, #23 `155e1e1`, #22 `bca4f5c`, #24 `89e1205`, #25 `4066aab`, the readout correction `8bcb269` and this change `9ebd84d`. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal), local server, the same harness and scenarios as `../final-2026-12-05/` (`m5.mjs.txt`, `m5-revs.mjs.txt`). One machine, one browser; not device evidence.

## What was interrupted

The first run (`run.out`, `results-all.jsonl`, `errors-all.log`; scripts `run.sh.txt`) was cut by the Mac sleeping. **All 5 large sessions failed** (`FAILED m5.mjs large`, no samples: `TypeError` at `m5.mjs:44`); revolution session 1 recorded a 946-second sampling gap and is **excluded**. A probe under `caffeinate` then ran a large session cleanly in 80 s. The cause of the early crashes is **not established beyond that coincidence**; it was not shown to be sleep. The failed outputs are kept. Valid results are the probe, the five large and one revolution session of `rerun.sh.txt` (`results-rerun.jsonl`, run under `caffeinate`), and revolution sessions 2–5 and the ordinary session of the first run.

## Peak memory at 1,000,000 steps [MB], limit 250 (main thread plus worker, V8 heap plus array buffers, no forced collection)

| Scenario | Sessions | Peak | Safe max | Over 250 | Previous (`final-2026-12-05`) |
|---|---|---|---|---|---|
| 30 new runs, 0.4 s apart | 6 | 150–172 | 172 | 0 | 150–173 |
| 30 new runs, no pause | 6 | 156–170 | 170 | 0 | 158–163 |
| Alternating two inputs | 6 | 156–163 | 161 | 0 | 158–175 |
| New input every 80 ms, 40 inputs | 6 | 165–171 | 166 | 0 | 166–170 |
| Analyze, playing, 20 runs | 6 | 174–187 | 187 | 0 | 159–183 |
| CSV export clicked while a run is computing | 6 | 212–218 | 213 | 0 | 196–207 |
| CSV export alone | 6 | 161–166 | 166 | 0 | 162–171 |
| **Inputs during 5 exports in a row** | 6 | **178–197** | 192 | 0 | 188–260 (2 of 6 over) |
| 10,800 revolutions, 20 runs | 5 | 222–240 | 220 | 0 | 220–239 |
| **10,800 revolutions, inputs during 5 exports** | 5 | **199–220** | 201 | 0 | 278–303 (5 of 5 over) |
| **10,800 revolutions, new input every 80 ms** | 5 | **220–230** | 214 | 0 | 221–297 (3 of 5 over) |
| Ordinary runs (one session) | 1 | 84–85 | 85 | 0 | 88 |

No page errors. Sampling gaps ≤ 57 ms in every kept session. **The 250 MB budget is met in every scenario and every kept session on this machine and browser.** Two figures are **higher** than before: export while computing (196–207 → 212–218) and Analyze playing (159–183 → 174–187); both stay within the budget and the cause was not investigated. The thinnest margins: 10,800 revolutions with 20 runs (240) and the export-while-computing case (218).

## Equivalence and responsiveness

- Step-cap CSV (81,585,696 bytes), ordinary CSV and impact CSV: SHA-256 **identical** to `../final-2026-12-05/` in all sessions (`e8414249…f01343d`; `8489fb38ac449778`; `20859cdc…db29`).
- Download click 32 ms, no long task (ordinary: 48 ms); export at the step cap 475–547 ms (earlier 412–475 ms): new runs wait that long during an export.
- Held inputs: 5 of 5 last inputs shown, 5 of 5 interrupted runs shown, in every session.
- `csv.test.ts`: the chunk-boundary and pause-count assertions are the same, at 1,000 rows (999 / 1,000 / 1,001 and 1,000 / 1,001 / 5,000).

## Not measured

Safari and Firefox (about 1,000 tasks and Blob parts per step-cap export); physical devices (class B–D, phone); slower devices where the added export time grows. Only the memory scenarios above were rerun with this change; the other checks are CI's.
