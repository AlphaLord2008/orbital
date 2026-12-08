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

In run 47944265822, 52 tests passed, 1 failed, 2 were skipped; all phone-readout tests passed.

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
