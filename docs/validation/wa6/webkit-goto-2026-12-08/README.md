# WebKit `page.goto` timeouts in CI: record and diagnostics (2026-12-08)

Status: **open. The root cause is not established.** This note records what the CI artifacts show and adds diagnostics. It changes no assertion, timeout, retry policy or acceptance criterion.

## Occurrences

All four are WebKit, in `e2e/journeys.spec.ts`, in the first `page.goto` of a test (`waitUntil: "load"`, 30 s test timeout). No Chromium or Firefox occurrence.

| Run | Date | Branch | Test | URL |
|---|---|---|---|---|
| 47252347203 | 2026-12-04 | wa6/memory-peak | CSV export holds every sample (WA-F15) | `/?v=1&h=400000&k=1&dt=1&d=10o&m=a` |
| 47270008062 | 2026-12-04 | wa6/closeout-prep | no detectable accessibility violations in Analyze, its dialogs and the phone sheets | `/?v=1&h=400000&k=1.1&dt=1&d=2o&m=a` |
| 47944265822 (job 147066143206) | 2026-12-07 | wa6/readout-collision (PR #29, head f1103f2) | a key pressed as a dialog closes is not lost (button) | `/` |
| 47973373698 (job 147165217595) | 2026-12-08 | wa6/csv-chunk (PR #30, head 352cb1b) | phone 360×640: nothing overflows, targets are 44 px, controls work | `/` |
| 48131547431 (job 147709612747) | 2026-12-08 | wa6/heap-investigation (PR #27 merged with main, head eb3e4f0) | phone 390×844: nothing overflows, targets are 44 px, controls work | `/` |
| 48204098659 | 2026-12-09 | wa6/coop-assessment (PR #34, documentation only, head 624e5d8) | keyboard: the scenario popover opens, edits and closes from the keyboard; Analyze tabs follow the arrow keys | `/` |

In run 47944265822, 52 tests passed, 1 failed, 2 were skipped; all phone-readout tests passed.

_Added 2026-12-08: the fifth row above was added after the first version of this note; the statements about the traces in this section apply to all five._

## What the traces show (identical signature in all four)

- The trace records one document request with no status, no timing and no response (`status -1`, `time -1`).
- The page never left `about:blank` (one blank screencast frame).
- No other request was recorded: no script, style, font or worker.
- Page creation took about 200 ms (run 47944265822); then 30 s passed.
- The test's own logic never ran.

## What this does and does not establish

- The application did not load, so application code is not involved in the stall, and test synchronization after navigation is not either.
- It is **not established** whether the request left the browser, reached the test server, or was answered and lost. The server had no log, so the traces cannot show that. A missing server-side request would not by itself show where the request was lost: the browser, the runner's loopback networking and the server are all still possible.
- `DOMContentLoaded` or `commit` would not help: both need response headers, which never arrived.
- A local attempt on macOS (120 navigations with new contexts, two parallel WebKit browsers, a logging copy of the server) showed no hang. That machine and WebKit build differ from the CI runner, so this is neither confirmation nor exclusion.

## Diagnostics added

`scripts/serve-dist.mjs`, when `ORBITAL_SERVER_LOG` is set, appends one JSON line per event: connection open and close (loopback port, requests carried), request arrival (method, path without the query string, whether a query was present, connection, nth request on it), response finish (status, duration) and a response that closed unfinished. It records no headers or bodies and does not change how a request is answered. CI sets the variable for the e2e step and uploads `web/apps/web/server-log` with `test-results` in the existing failure artifact `e2e-<browser>-results`.

How to read it next time: take the hung test's start time from the trace (`wallTime`) and look at the server log around it. A request line with no response line, or a connection that opened with no request, points at the server side or at the connection. No matching connection or request narrows it to before the server, but does not name the layer.

## Rerun of the failed job on PR #29

Rerun once, 2026-12-08, of the failed WebKit job (run 47944265822, attempt 2, same head commit f1103f2). It uses PR #29's own workflow file, so it does **not** include these diagnostics.

- Result: WebKit 53 passed, 2 skipped, 0 failed. The test that hung (`journeys.spec.ts:329`, button) and its escape sibling both passed.
- All 10 checks on PR #29 passed after the rerun (Chromium and Firefox were unchanged from attempt 1).
- What it means: the hang did not recur on this attempt. It does not explain the first failure, and one pass does not show the problem is gone. There is no server log for the failed attempt.

## Open

The issue stays open until a root cause is established. A recurrence is a new occurrence in the table above.

## Fourth occurrence (2026-12-08, appended)

Run 47973373698, job 147165217595, PR #30 (base main at the time, head 352cb1b): WebKit 52 passed, 2 skipped, 1 failed. The failed test is `journeys.spec.ts:230`, phone 360×640, which timed out in `page.goto` at `ready()` (`waitUntil: "load"`, 30 s). The other nine checks passed. This is the second consecutive PR affected. PR #30 was not rerun.

Its trace has the same signature as the other three: one document request for `/` with no status and no timing (`status -1`, `time -1`), a single blank screencast frame, no other request, and the test's own logic never reached. It is a different test, branch and viewport again. This run predates the diagnostics, so there is no server log for it.

## Correction to the first version of the diagnostics (2026-12-08, appended)

Review of the change found two problems in the first commit (`ba9071e`), both fixed in the next commit:

1. **It changed server behaviour.** The log added a `clientError` listener. Attaching one replaces Node's default handling of a malformed request, so such a request got no reply at all. Reproduced: with the listener, a malformed request received no response within 1.5 s; the default answers `400 Bad Request`. The listener is removed (a connection closed after an error is still visible as `hadError` on `conn-close`) and a test now checks that an instrumented server answers a malformed request exactly as an uninstrumented one does. None of the four hung runs used this version.
2. **It logged the query string.** The log now records the path only, plus whether a query was present. A test checks that a query value and a fragment never appear. Reason: a query string can carry anything a link carries and the log does not need it. The hung test is identified by time and connection, not by its parameters.

Also: the `length` field is removed (always null: see below), the description under "Diagnostics added" was rewritten to match the shipped code, and opening or writing the log can no longer stop or change the server. A log path that cannot be opened is skipped silently, and a write error disables logging.

## Verification against a production build (2026-12-08, appended)

Production build of this branch, served by `serve-dist.mjs` on two ports, one plain and one with the log:

- **Behaviour unchanged:** 108 paths (the entry page, the entry page with a query, `/index.html`, `/favicon.svg`, a missing path, `/_headers` and all 102 files under `assets/`) compared by status, size, body bytes and headers except `Date`: 0 differences.
- **Log content:** 432 lines; response statuses 106 × 200 and 2 × 404; no line contains a query value.
- **Real browser:** WebKit (Playwright, local macOS, 3 fresh contexts, `waitUntil: "load"`) loading the production build: 15 requests, 15 responses, all 200, none aborted, 12 connections opened and closed, at most 2 requests on a connection. No hang.
- **Not established:** that this works on the CI runner. The first CI failure with the log in place will show that. The log records no response size (the server's `res.end(body)` makes Node add a `Content-Length` that the log cannot see; the first version's `length` field was always null and was removed), so a truncated body would show as `res-aborted` or a missing `res-finish`, not as a size.

## Fifth occurrence, with the server log (2026-12-08, appended)

Run 48131547431, job 147709612747, PR #27 merged with `main` (head eb3e4f0, which contains the request log from the first PR of this note). WebKit 52 passed, 2 skipped, 1 failed: `journeys.spec.ts:230`, phone 390×844, `page.goto` timed out at `ready()` (`waitUntil: "load"`, 30 s). Chromium and Firefox passed. This is the first occurrence with a server log. Trace signature as before: one document request with no status and no timing, one blank screencast frame, no other request, the test's own logic never reached. Playwright 1.65.1, WebKit reporting Safari 27.2.

### Correlation of the trace with the server log (UTC, same machine and clock)

| Time | Source | Event |
|---|---|---|
| 18:37:56.584 | trace | `goto` starts |
| 18:37:56.588 | server | connection 43 opens |
| 18:37:56.590 | server and trace | `GET /` arrives; the trace records the document request at the same millisecond |
| 18:37:56.591 | server | response finishes, status 200, 1 ms |
| 18:37:56.591 to 18:38:02.591 | server | nothing more on connection 43 |
| 18:38:02.591 | server | connection 43 closes, 6.0 s after the response, no error |
| 18:38:26.584 | trace | 30 s after `goto` started; the test times out at 18:38:26.5 |

Whole run, from the server log: 793 requests and 793 finished responses (all status 200), 200 connections opened and closed, none with an error, none opened without a request, 0 aborted responses, slowest response 10 ms. 22 of those 200 connections, all healthy, closed after 6.0 s idle in the same way as connection 43 (likely Node's 5 s keep-alive timeout plus its default 1 s buffer; not tested). After `/`, no further request arrived on connection 43, and no script, stylesheet or font request from this page can be identified in the 30 s (the server log has no headers, so requests are attributed to a page only by connection and timing, and the other worker was loading pages concurrently); every other load requested its first script about 100 ms after the document. The other WebKit worker kept loading pages from the same server throughout.

### What is established and what is not

Established by this run: the server received the request, wrote a complete `200` and was healthy. So "the request never reached the server" is **ruled out for this occurrence**, which answers, for this occurrence, the open question above (whether the server ever received the request). The other four occurrences have no server log. The application did not run (it is loaded by that document) and test synchronization after `goto` is not involved.

Not established: whether the bytes reached the browser, whether WebKit read them, or whether WebKit started loading the document and Playwright was not told. "Response finished" means the server handed the bytes to the operating system. The stall comes after the server handed the bytes to the operating system; where it stalls from there (the loopback path, WebKit's network or page process, or Playwright's connection to WebKit) is not established. An empty socket receive queue would not show that WebKit processed the response.

### Upstream trackers (searched 2026-12-08; read-only; trackers not otherwise queried)

- WebKit bug 327297 (status NEW, no assignee, no fix at last modification 2026-10-19): "A navigation that switches browsing context group (COOP) sometimes never commits, leaving the old document in place". Reported on Linux with Playwright's WebKit 26.6 (WPE) and WebKitGTK 2.54.1. In the report, the destination "usually commits at once. Sometimes it never commits: nothing loads, no error is reported"; the provisional page in the new process reports a cancelled load, the request is reissued in the old process and never commits; stalls get more frequent under CPU contention; Chromium and Firefox did not stall. No safe general workaround. It links no Playwright issue.
- WebKit bug 258513 (2023): the page `load` event sometimes does not fire under Playwright's WebKit; refers to Playwright issue 23574, which I have not opened. Playwright issue 9065 ("Frame load interrupted", WebKit only) is a different symptom.
- No Playwright issue matching this exact symptom was found. That is a statement about a few searches, not about the trackers.

### Hypothesis (not a finding)

ORBITAL serves `Cross-Origin-Opener-Policy: same-origin` on every response (`apps/web/public/_headers`, ADR-0006 §4), including the e2e test server. Bug 327297 names a COOP browsing-context-group switch as its trigger. Consistent with the hypothesis: WebKit only, Linux CI only so far, the server answers, the page never commits. Not consistent or not known: the bug describes a `location.replace` between two documents with different COOP on WebKit 26.6, whereas these are first navigations in a fresh context on WebKit 27.2; the bug's network log shows the stalled request as failed after about 2.7 s, whereas the traces here show no status and no failure. The reproduction (PR #32) tests it by varying that one header.

## Diagnostics added after the fifth occurrence (2026-12-08, appended)

WebKit job only, written to `server-log/` and uploaded only when the job fails (the existing failure artifact):

- `sockets.log`: `ss -tanpi` for the test port every second (state, queue sizes, bytes sent, acknowledged and received per socket), capped at 20 MB. Sampling is once a second, so a connection that lives for a millisecond can be missed; the hung connection stayed open 6 s.
- `protocol.log`: Playwright protocol and browser debug output, filtered to navigation and network messages (requests, responses, load events, page and context creation, target creation, destruction and commit), each line cut to 500 characters, at most the last 30 MB. Measured locally on 10 tests: 77 MB unfiltered, 274 KB filtered. The filter keeps `Target.didCommitProvisionalTarget` and extra `Target.targetCreated` events, which show a process swap. Other stderr lines stay in the job log (last 200).
- Playwright's own `DEBUG_FILE` was not used: each Playwright process would open the same file for writing and overwrite the others.
- Content: localhost URLs, request headers sent to the local test server, the browser's own stderr. No secrets are expected in these streams; that has not yet been checked against a CI capture. The artifact of a public repository can be downloaded by anyone signed in to GitHub (retention 7 days).
- Caveat: debug logging changes timing slightly. A local comparison of 10 WebKit tests showed 48.4 s without and 45.8 s with it (noise, not an effect). Whether it changes the stall rate is unknown.

## Reproduction

PR #32 (draft, investigation): a static page, no ORBITAL code, served by the same test server with ORBITAL's headers, variants on the CI runner image. Results are in the next section.

## Reproduction results (2026-12-08, appended)

Setup (PR #32): `web/spikes/webkit-goto-repro/`. A static page (HTML, one stylesheet, one script) served by `scripts/serve-dist.mjs` with ORBITAL's `_headers`, or one variant of them. Each worker launches its own WebKit and navigates in a loop; a navigation that does not reach the awaited event within 10 s is a stall. Runner: ubuntu-24.04, Node 26.13.1, Playwright 1.65.1, WebKit 27.2 (the e2e job's image and versions). 15 minutes per variant. Two full runs of the first nine variants (the second after adding variants J to P) plus five more variants that ran (L did not). The per-variant summary JSON of both runs is committed in `repro-results/` (see its README); the server logs (132 MB in all) stay workflow artifacts of PR #32 for 14 days. Every counted stall, 394 in all, was a `page.goto` timeout ("Timeout 10000ms exceeded"); there were no other navigation errors and no setup errors.

| Variant | COOP | Workers | Context | Other | Run 1 stalls / navigations | Run 2 stalls / navigations |
|---|---|---|---|---|---|---|
| A | same-origin | 2 | new per navigation | | 5 / 4,966 | 8 / 4,812 |
| B | removed | 2 | new | | 0 / 9,658 | 0 / 6,255 |
| C | same-origin | 1 | new | | 1 / 3,364 | 0 / 2,693 |
| D | same-origin | 4 | new | | 22 / 5,512 | 10 / 3,643 |
| E | removed | 4 | new | | 0 / 11,908 | 0 / 11,740 |
| F | same-origin | 2 | one context, new page | | 63 / 4,650 | 60 / 4,890 |
| G | same-origin | 2 | new | `Connection: close` | 5 / 4,348 | 4 / 4,652 |
| H | same-origin | 2 | new | 2 busy-loop processes | 13 / 2,843 | 20 / 3,109 |
| I | removed | 2 | new | 2 busy-loop processes | 0 / 6,972 | 0 / 4,149 |
| J | same-origin | 2 | one context | waits for `commit` | not run | 63 / 6,042 |
| K | same-origin | 2 | one context | waits for `domcontentloaded` | not run | 63 / 5,461 |
| M | unsafe-none | 2 | one context | | not run | 0 / 8,706 |
| N | same-origin-allow-popups | 2 | one context | | not run | 57 / 4,968 |
| P | removed | 2 | one context | control for F, J, K, M, N | not run | 0 / 11,051 |
| L | same-origin | 2 | one context | 60 s timeout, one more `goto` after a stall | not run | **never ran**: the job hung in the browser install step and was cancelled at the 35-minute limit (not the reproduction); re-pushed with a step time limit |

Totals: COOP `same-origin` 337 stalls in 60,985 navigations (0.55 %); header removed 0 in 61,733 (95 % upper bound about 0.005 % by the rule of three); `unsafe-none` 0 in 8,706; `same-origin-allow-popups` 57 in 4,968 (1.15 %).

### Established by the reproduction (Linux CI runner, WebKit 27.2, Playwright 1.65.1)

1. **The stall reproduces without any ORBITAL application code**, and appeared only with `Cross-Origin-Opener-Policy: same-origin` or `same-origin-allow-popups`. Header removed or `unsafe-none`: no stall in 70,439 navigations across five variants (`unsafe-none` only with one shared context, once); `same-origin` or `same-origin-allow-popups`: stalls in every variant that ran enough navigations. Other COOP values were not tested. Two independent runs agree in direction and rough size.
2. **Same signature as the suite's occurrence, as far as the logs can show.** For every one of the 394 stalls, at least one document request reached the server between 50 ms before and 100 ms after the stalled `goto` started; none had zero. For the 218 that could be matched to exactly one request (no other document request in that window; the other 176 overlap another worker's navigation and cannot be attributed), the request arrived 2 to 30 ms after `goto` started, the server finished a `200`, none was aborted, and no later request arrived on that connection. The "no later request" check covers the same connection only (so it says nothing for the 5 matches with `Connection: close`, where each connection carries one request) and was not made across other connections; the matched set is biased towards times when the other worker was idle or not navigating. The one stall of the single-worker variant C (run 1) is the only one where every request in the 10 s afterwards would belong to that page; it had none.
3. **Waiting for another event does not avoid it.** Waiting for `commit` (63 stalls in 6,042) or `domcontentloaded` (63 in 5,461) stalls as often as waiting for `load` (60 in 4,890): the navigation does not commit. Using `domcontentloaded` in the test helper is not a remedy.
4. **No evidence that connection handling matters in this reproduction.** One request per connection (`Connection: close`): 9 in 9,000 against 13 in 9,778 with keep-alive. At these counts a modest effect is not excluded.
5. **Concurrency and CPU load raise the rate** (per navigation, both runs combined): 1 worker 0.017 %, 2 workers 0.13 %, 4 workers 0.35 %, 2 workers with 2 busy-loop processes 0.55 %. Directional only: few events in the low cells, one runner per variant.
6. **Context lifecycle matters.** A new page in an existing context stalled at 1.29 %, ten times the 0.13 % of a new context per navigation; the matching header-removed control had 0 in 11,051.
7. With a new context per navigation, header-on navigations are slower (median 129 to 476 ms against 25 to 47 ms with the header off), which fits extra work per navigation. With one context and a new page the medians are about the same (38 to 40 ms against 25 ms). That is an observation; the mechanism was not observed.

### Not established

- That this is the defect in WebKit bug 327297. The trigger is similar (a COOP browsing-context-group switch); the details differ (that report is `location.replace` between two documents, on WebKit 26.6). It is the closest match found, not a confirmed one.
- The mechanism (for example a process swap that fails). The diagnostics in PR #33 record the protocol events that would show it and have not yet caught a stall.
- Whether stock Safari, macOS or iOS are affected. A local macOS Playwright WebKit run (2,981 navigations, 4 workers, 4 busy-loop processes, header on) had 0 stalls; at the Linux rates (0.02 % to 1.3 %) that is too few navigations to say.
- Chromium and Firefox in the reproduction: not run (the suite has shown no such stall in either).
- Whether a stalled navigation ever completes, and whether one more `goto` gets through (variant L, not yet run).
- Which context pattern ORBITAL's tests are closest to: each test gets a new context, but a test may navigate several times on one page.
- Whether production users could meet it: the reproduction is Playwright's Linux WebKit, not a user's browser.

### Where this leaves the decision

ADR-0006 §4 specifies `Cross-Origin-Opener-Policy: same-origin`, and `e2e/smoke.spec.ts` asserts it, so the test server and production serve it by design. Nothing here changes either: removing it from the test server would stop testing the production header policy, and removing it from production would revise ADR-0006 and an existing assertion. Those are the owner's decisions. The issue stays open until one is taken and the effect is measured.

## Third run and variant L (2026-12-08, appended)

A third run of all fifteen variants on the CI runner (same image and versions; this time variant L ran). Per-variant summaries are in `repro-results/run3/`. Per variant, run 3 stalls / navigations: A 2 / 3,663; B 0 / 9,741; C 0 / 2,206; D 10 / 4,338; E 0 / 11,934; F 64 / 5,843; G 2 / 3,213; H 11 / 2,164; I 0 / 5,988; J 68 / 6,835; K 83 / 6,635; **L 27 / 3,843**; M 0 / 11,145; N 69 / 6,745; P 0 / 8,908. It agrees with runs 1 and 2 in direction and size for every variant.

Totals over the three runs (all runs, all variants):

| COOP header | Stalls / navigations | Rate |
|---|---|---|
| `same-origin` | 604 / 99,725 | 0.61 % |
| `same-origin-allow-popups` | 126 / 11,713 | 1.08 % |
| removed | 0 / 98,304 | 0 (95 % upper bound about 0.003 % by the rule of three) |
| `unsafe-none` | 0 / 19,851 | 0 |

All 730 stalls were `page.goto` timeouts (703 of 10 s and the 27 of variant L at 60 s); no other navigation error and no setup error occurred. Rates over three runs: 1 worker 0.012 % (1 / 8,263), 2 workers 0.11 % (15 / 13,441), 4 workers 0.31 % (42 / 13,493), 2 workers with 2 busy-loop processes 0.54 % (44 / 8,116); `Connection: close` 0.09 % (11 / 12,213), with no sign of an effect; one context with a new page per navigation (variant F) 1.22 % (187 / 15,383), about ten times the new-context case.

**Variant L (60 s timeout, one more `goto` after a stall):** none of its 27 stalled navigations completed within 60 s, so these are not slow loads that finish a little late. Afterwards `page.url()` was still `about:blank` in all 27, and one more `goto` on the same page succeeded in all 27 (24 to 55 ms, median 30 ms). That one more `goto` is a diagnostic here, not a proposed remedy: a retry in the suite is outside what the owner allows, and it would hide the defect instead of explaining it. It matches the bug report's remark that calling `location.replace()` again "usually gets the navigation through".

(Run 4 repeated variant L: 29 stalls at the 60 s timeout, all 29 still at `about:blank`, all 29 follow-up `goto`s succeeded in 19 to 41 ms; see the fourth run below.)

The PR #32 script was revised after review (other errors and setup errors counted apart, narrower server matching, time limits). The three runs above used the earlier versions; run 4, below, used the revised one.

## Fourth run, with the revised script (2026-12-08, appended)

All fifteen variants again (`repro-results/run4/`). Same direction and size as runs 1 to 3: header removed 0 stalls in 37,064 navigations (B, E, I, P), `unsafe-none` 0 in 11,243 (M); `same-origin` 277 stalls in 42,698 navigations; `same-origin-allow-popups` 62 in 6,513. Of the 339 stalls, all were timeouts: 0 other navigation errors and 0 setup errors. 147 were matched to exactly one document request (window 50 ms before to 100 ms after the start); all 147 were answered `200`, none aborted, none had a later request on the same connection; the other 192 were ambiguous (several workers navigating at once). None had no request in the window.

Totals over the four runs: `same-origin` 881 stalls / 142,423 navigations (0.62 %); `same-origin-allow-popups` 188 / 18,226 (1.03 %); header removed 0 / 135,368 (95 % upper bound about 0.002 % by the rule of three); `unsafe-none` 0 / 31,094 (95 % upper bound about 0.01 % by the rule of three). 1,069 stalls in all, every one a `page.goto` timeout.

## Newer Playwright pre-release (2026-12-08, appended)

One check on PR #32's branch (run 48165225008): the reproduction with `same-origin`, 15 minutes per variant, using `@playwright/test` 1.66.0-alpha-2026-11-30 installed in the job only (8 days old, within the repository's 7-day release-age rule; nothing committed to `package.json` or the lockfile). The job installed WebKit revision 2403 (27.2) instead of 2388. Variant F (one context, 2 workers): 61 stalls in 4,668 navigations (1.31 %); variant D (new context, 4 workers): 22 in 5,110 (0.43 %); all 83 were `page.goto` timeouts, no other error. The same rates as WebKit 2388, so revision 2403 still stalls. Stable 1.65.2 (2026-12-01) ships revision 2388, the build in use. One build and one run per variant: this shows the stall is present in 2403, not that no later build fixes it. The summaries are in `repro-results/newer-playwright/`.

## Sixth occurrence (2026-12-09, appended)

Run 48204098659, PR #34 (documentation only, head 624e5d8; the code is `main`, which still serves `Cross-Origin-Opener-Policy: same-origin`). WebKit 52 passed, 1 failed (`journeys.spec.ts:358`, keyboard: the scenario popover opens, edits and closes from the keyboard; Analyze tabs follow the arrow keys); Chromium and Firefox and the other checks passed. `page.goto` timed out at `ready()` (`waitUntil: "load"`, 30 s). Trace as before: one document request with no status, one blank screencast frame, no other request. The second occurrence with the server's request log; it matches the fifth in every point:

| Time (UTC, 2026-12-09) | Source | Event |
|---|---|---|
| 01:24:47.485 | trace | `goto` starts |
| 01:24:47.494 | server | connection 71 opens |
| 01:24:47.496 | server and trace | `GET /` arrives; the trace records the document request at the same millisecond |
| 01:24:47.497 | server | response finishes, status 200, 1 ms |
| 01:24:47.497 to 01:24:53.502 | server | nothing more on connection 71 |
| 01:24:53.502 | server | connection 71 closes, 6.0 s after the response, no error |

Whole run: 802 requests and 802 finished responses (all 200), 196 connections opened and closed, 0 aborted. Another connection (72) opened 30 ms later and served its own `/` normally (the other worker's navigation). Same reading as the fifth occurrence: the server received the request and answered promptly; what happened afterwards, inside WebKit or between the server and WebKit, is not established. This is evidence of recurrence with the header present; it does not prove the cause (the reproduction does). The run is also a reminder that a documentation-only change fails the required WebKit check at the rate of this issue.

**Rerun (2026-12-09, owner-approved once).** The failed WebKit job of run 48204098659 was rerun once on the unchanged commit (624e5d8), as attempt 2: it passed (53 passed, 2 skipped, 0 failed). This does not explain the first attempt, which stays recorded above with its trace and server log (the attempt-1 artifact was downloaded before the rerun; the sixth row of the occurrence table stands). One pass is not evidence that the problem is gone. No further rerun was made.
