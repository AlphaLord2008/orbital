# WebKit `page.goto` timeouts in CI: record and diagnostics (2026-12-08)

Status: **open. The root cause is not established.** This note records what the CI artifacts show and adds diagnostics. It changes no assertion, timeout, retry policy or acceptance criterion.

## Occurrences

All three are WebKit, in `e2e/journeys.spec.ts`, in the first `page.goto` of a test (`waitUntil: "load"`, 30 s test timeout). No Chromium or Firefox occurrence.

| Run | Date | Branch | Test | URL |
|---|---|---|---|---|
| 47252347203 | 2026-12-04 | wa6/memory-peak | CSV export holds every sample (WA-F15) | `/?v=1&h=400000&k=1&dt=1&d=10o&m=a` |
| 47270008062 | 2026-12-04 | wa6/closeout-prep | no detectable accessibility violations in Analyze, its dialogs and the phone sheets | `/?v=1&h=400000&k=1.1&dt=1&d=2o&m=a` |
| 47944265822 (job 147066143206) | 2026-12-07 | wa6/readout-collision (PR #29, head f1103f2) | a key pressed as a dialog closes is not lost (button) | `/` |

In run 47944265822, 52 tests passed, 1 failed, 2 were skipped; all phone-readout tests passed.

## What the three traces show (identical signature)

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

`scripts/serve-dist.mjs`, when `ORBITAL_SERVER_LOG` is set, appends one JSON line per event: connection open and close (loopback port, requests carried), request arrival (method, path and query, connection, nth request on it), response finish (status, declared length, duration), a response that closed unfinished, and client errors. It records no headers or bodies and does not change how a request is answered. CI sets the variable for the e2e step and uploads `web/apps/web/server-log` with `test-results` in the existing failure artifact `e2e-<browser>-results`.

How to read it next time: take the hung test's start time from the trace (`wallTime`) and look at the server log around it. A request line with no response line, or a connection that opened with no request, points at the server side or at the connection. No matching connection or request narrows it to before the server, but does not name the layer.

## Rerun of the failed job on PR #29

Rerun once, 2026-12-08, of the failed WebKit job (run 47944265822, attempt 2, same head commit f1103f2). It uses PR #29's own workflow file, so it does **not** include these diagnostics.

- Result: WebKit 53 passed, 2 skipped, 0 failed. The test that hung (`journeys.spec.ts:329`, button) and its escape sibling both passed.
- All 10 checks on PR #29 passed after the rerun (Chromium and Firefox were unchanged from attempt 1).
- What it means: the hang did not recur on this attempt. It does not explain the first failure, and one pass does not show the problem is gone. There is no server log for the failed attempt.

## Open

The issue stays open until a root cause is established. A recurrence is a new occurrence in the table above.
