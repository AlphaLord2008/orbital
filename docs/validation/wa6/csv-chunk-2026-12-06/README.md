# WA-6: CSV export chunk size 20,000 → 1,000 rows: memory acceptance, 2026-12-06

Owner-approved 2026-12-06. The only code change is `ROWS_PER_CHUNK` in `sim/csv.ts` (reason: `../heap-investigation-2026-12-05/`). Output is the same for any chunk size.

**Build** (differs from the earlier run in more than the chunk size, which used #20 `ab72db5`, #23 `d8e6354`, #22 `681a483` and had neither #25 nor the readout correction, so differences cannot be put down to the chunk size alone): local merge of `main` (`bf828cb`) with #20 `3bfcd7c`, #21 `6494b73`, #23 `155e1e1`, #22 `bca4f5c`, #24 `89e1205`, #25 `4066aab`, the readout correction `8bcb269` and this change `9ebd84d`. MacBook Pro M3 Pro, Chromium 159 (ANGLE Metal), local server, the same harness and scenarios as `../final-2026-12-05/` (`m5.mjs.txt`, `m5-revs.mjs.txt`). One machine, one browser; not device evidence.

## What was interrupted

The first run (`run.sh.txt`, `run.out`, `results-all.jsonl`, `errors-all.log`) was interrupted while the Mac was asleep, **a hypothesis, not shown**. **All 5 large sessions failed**, with these logged modes: three `TypeError` at `m5.mjs` (empty sample set in a phase), one `waitForFunction` 60 s timeout in `runAlt`, one `locator.click` 30 s timeout on the Scenario chip. Three of the failures ended about 30 s apart; large session 5 and revolution session 1 took 16 and 16.5 minutes, and revolution session 1 recorded a 946-second sampling gap and is **excluded**. A probe run under `caffeinate` completed cleanly in 80 s. Why the early sessions failed is **not established**. All failed outputs are kept.

Valid results: the probe, 5 large and 1 revolution session of `rerun.sh.txt` (`results-rerun.jsonl`; the probe, which ran first under `caffeinate` with the same script and build, is line 1 of that file and is not in `rerun.sh.txt`), revolution sessions 2–5 of the first run, and 5 ordinary sessions (`ord.sh.txt`: line 1 of `results-all.jsonl` plus `results-ordinary.jsonl`). Scripts that ran: `m5.mjs` SHA-256 `07aa0e8d…90c4d`, `m5-revs.mjs` `ea5f1842…baee` (from `<scratch>/s5`, the location `../final-2026-12-05/` used; the harness is believed unchanged, not proven byte-identical).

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
| Ordinary runs (40 new, two revisits of 10) | 5 | 83–87 | 87 | 0 | 88 (one session) |

No page errors. Sampling gaps ≤ 57 ms in every kept session. **The 250 MB budget is met in every scenario and every kept session on this machine and browser.** Some figures are **higher** than before: export while computing (196–207 → 212–218), Analyze playing (159–183 → 174–187), 30 runs with no pause (upper 163 → 170), 80 ms inputs (170 → 171), 10,800 revolutions with 20 runs (239 → 240); all stay within the budget and the cause was not investigated. The thinnest margins: 10,800 revolutions with 20 runs (240) and the export-while-computing case (218).

## Equivalence and responsiveness

- Step-cap CSV (81,585,696 bytes): identical SHA-256 to the earlier accepted run in all 6 large sessions; ordinary and impact CSV identical in the ordinary sessions (the revolution sessions record no hash) (`e8414249…f01343d`; `8489fb38ac449778`; `20859cdc…db29`).
- Download click 32 ms, no long task (ordinary: 48 ms); export at the step cap 475–547 ms (earlier 412–475 ms): new runs wait that long during an export.
- Held inputs: in the 6 large sessions 5 of 5 last inputs shown and 5 of 5 interrupted runs shown; in the revolution sessions 5 of 5 last inputs shown (ordinary sessions do not test it).
- `csv.test.ts`: the chunk-boundary and pause-count assertions are the same, at 1,000 rows (999 / 1,000 / 1,001 and 1,000 / 1,001 / 5,000).

## Not measured

Safari and Firefox (about 1,000 tasks and Blob parts per step-cap export); physical devices (class B–D, phone); slower devices where the added export time grows. Only the memory scenarios above were rerun with this change. Local checks: `local-checks.log` (Chromium only); the rest is CI's. `../heap-investigation-2026-12-05/` is on #27 and `../final-2026-12-05/` is on `main`; neither is on #22's base until those merge.
