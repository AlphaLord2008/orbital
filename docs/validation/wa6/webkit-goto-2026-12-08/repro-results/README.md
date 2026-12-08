# Reproduction results: per-variant summaries (2026-12-08)

`run1/` to `run4/` hold one JSON per variant: its configuration, the headers sent, navigation and stall counts, load-time percentiles, and each stall (worker, iteration, start time, duration, error, server view). They come from the artifacts of PR #32 (`web/spikes/webkit-goto-repro/`), four runs on the CI runner image. The server logs (132 MB) are not committed; they stay workflow artifacts for 14 days.

Caveats, so the files are read correctly:

- Run 1 used the first version of the script. Its `server` field per stall was matched with a flawed rule (a 3 s window that could pair a stall with an earlier navigation's request) and is **not used** anywhere in the note. The counts of navigations and stalls are not affected.
- Run 2's `server` field uses a 3 s window that leaves most stalls ambiguous. The note's server-side statements were recomputed from the server logs with a window of 50 ms before to 100 ms after the start of each stall, not from this field.
- Variant L (60 s timeout, one more `goto` after a stall) did not run in run 2: its job hung in the browser install step and was cancelled. It ran in run 3.
- Run 3's `server` field is the 3 s window of run 2; see above.
- Stalls are `page.goto` timeouts: 10 s in all but variant L (60 s). Over runs 1 to 3, 730 stalls; run 4 (revised script) 339 stalls; no other navigation error and no setup error in any run.
- Run 4 used the revised script: the `server` field uses the 50 ms before to 100 ms after window, and the JSON adds `otherNavigationErrors`, `setupErrors` and `stallsMatchedToOneRequest`.
