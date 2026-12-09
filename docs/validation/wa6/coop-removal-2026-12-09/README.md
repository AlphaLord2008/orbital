# Removing Cross-Origin-Opener-Policy: validation (2026-12-09)

Implements ADR-0006 amendment 4a (owner-approved 2026-12-08; PR #41). Plan: `docs/validation/wa6/coop-assessment-2026-12-08/` §8. This note records what ran, what it showed, and what did not run.

## The change

Four files: `web/apps/web/public/_headers` (one line out; the test server applies the same file), `web/apps/web/e2e/smoke.spec.ts` (one assertion, now `toBeUndefined()`), `.github/workflows/deploy.yml` (the COOP check fails if the header is served, in the `if grep … exit 1` form of PR #36) and `web/scripts/deploy-headers-check.test.mjs` (fixtures). Plus ADR-0006 (revision row 5) and the roadmap update. No `package.json`, lockfile, Playwright config, other header, browser, assertion or timeout changed.

## Test first

| Check | Against today's behaviour (header still served) | After the change |
|---|---|---|
| `deploy-headers-check.test.mjs` | 3 of 11 fail (the GOOD fixture without COOP, and the two new "COOP served" cases) | 11 of 11 pass |
| `smoke.spec.ts` "production security headers are served", Chromium | Fails: `Received: "same-origin"` | Passes in Chromium, Firefox and WebKit (local) |

## Local header comparison (not the plan's preview parity)

The same build served twice with `serve-dist.mjs`, once with the `_headers` from `main` and once with the new one, compared on 7 paths (page, `index.html`, a script, a font, `favicon.svg`, `methodology.html`, a 404): status, every header except `date`, and body bytes. On every path the only difference is the removed COOP header; every other header and every body is identical. The test server and the Deploy check now state the same policy. The per-path output of the first run was not kept; the comparison was re-run on the same build and is saved as `parity.out` (script `parity.sh.txt`): 7 paths, 7 COOP-only differences, 0 unexpected. **Not done:** parity against a deployed preview or production (needs the owner's deployment); whether Cloudflare adds a COOP header of its own once `_headers` omits it can only be seen there.

## CI

Run 48221902064 on `1a3aecd` (the code commit): all 10 checks pass, including the end-to-end suite in Chromium, Firefox and WebKit, Lighthouse with the production headers, and the web job (format, lint, typecheck, unit, boundary, build, size). CI is authoritative for the three-engine end-to-end run; no local full run was made. One passing WebKit run is not evidence about the navigation stall (it was intermittent; see the evidence note); monitoring over later runs continues.

## Memory on Chromium (250 MB limit; peak V8 heap plus array buffers, main thread and worker, no forced collection)

The recorded harness (`m5.mjs`, `m5-revs.mjs`; hashes as in the earlier validation notes), Chromium 159.0.8154.6, the same Mac, caffeinate on. The "before" and "after" builds are the **same bytes** served with the old and the new `_headers`, interleaved. Peak MB per phase, range over sessions (run-to-run variance is visible in the table itself):

| Phase | Before (header served), n=2 sessions (revolutions rows n=3) | After (header removed), n=3 sessions (revolutions rows n=3) |
|---|---|---|
| Ordinary: 40 new runs | 86 | 86 to 87 |
| Ordinary: revisit the first 10 | 87 to 91 | 86 to 87 |
| Ordinary: revisit the last 10 | 83 | 83 to 84 |
| Large: CSV export at the step cap | 162 to 163 | 161 to 167 |
| Large: 30 more, no pause | 159 to 160 | 156 to 160 |
| Large: 30 new runs at the step cap | 151 to 165 | 151 to 167 |
| Large: CSV export clicked while a run is computing, 5 | 210 to 212 | 210 to 214 |
| Large: alternate two inputs ×10 | 162 to 181 | 158 to 173 |
| Large: inputs during CSV exports (held), 5 exports | 183 to 185 | 175 to 191 |
| Large: playing in Analyze, 20 runs | 181 to 184 | 172 to 181 |
| Large: superseded inputs (every 80 ms) ×40 | 169 to 175 | 167 to 170 |
| 10,800 revolutions: 20 runs | 217 to 231 | 222 to 223 |
| 10,800 revolutions: inputs during CSV exports (held), 5 exports | 200 to 202 | 204 to 219 |
| 10,800 revolutions: new input every 80 ms ×40 | 221 to 230 | 222 to 227 |

Highest peak: 231 MB before, 227 MB after. Every session is under 250 MB; no session had a page error. The after build is within the earlier recorded ranges: ordinary 83 to 87 and large phases 150 to 218 (plan §8, `docs/validation/wa6/coop-assessment-2026-12-08/`), and 10,800 revolutions 199 to 240 (`docs/validation/wa6/csv-chunk-2026-12-06/`). CSV output is unchanged: the ordinary-run hash (`8489fb38ac449778`) and the impact-run hash (`20859cdc…db29`) are identical before and after; download-click latency at the step cap 32 ms, both before and after; for the ordinary run 48 ms before and 32 to 48 ms after.

Limits: one machine, Chromium only, 2 to 3 sessions per cell; the Mac's GPU path (`--use-angle=metal`) differs from CI's software rendering. **No consistent difference was detected** and every peak is under 250 MB; two rows do not overlap, in opposite directions (ordinary "revisit the first 10": 87 to 91 before, 86 to 87 after; 10,800 revolutions "inputs during CSV exports": 200 to 202 before, 204 to 219 after), which is what 2 to 3 sessions per cell can be expected to show. It says nothing about Safari, Firefox, phones or slower devices.

Raw data, kept here: `mem-results.jsonl`, `mem-revs-results.jsonl`, `mem.out`, `mem-revs.out`, empty error logs, and the scripts as `mem.sh.txt`, `mem-revs.sh.txt` (local paths replaced by `<home>`, `<scratch>`). Before and after alternate in two rounds (and in three for the revolutions run); `mem.sh.txt` then adds one more ordinary and one more large session, both after, which is why after has n=3.

## Isolation-dependent features search

The plan's repeat repository search (SharedArrayBuffer, Atomics, `crossOriginIsolated`, window.open/opener) over `web/apps/web/src` and `web/packages/engine/src`: no matches. The deferred append to `docs/validation/wa6/webkit-goto-2026-12-08/README.md` (assessment §7 item 5) waits for the monitoring period.

## Independent review

The reviewer approved the four-file diff. A second review asked for the raw evidence to be committed and for wording fixes (latency, n in the table headers, the isolation search); these are done in the later commit, and the reviewer's re-check of them approved. Follow-ups made in this PR: ADR-0006 line "until the implementation merges" and revision row 5, a roadmap update, and the PR body wording (parity pending a preview, CI results cited, test-file changes described as following from the approved Deploy check).

## Not run, and still required

- **Stock Safari on macOS and on iPhone, before public release** (owner's condition; the 50-load procedure in `docs/validation/wa6/device-validation.md` §5, approved by the owner on 2026-12-09 as a compatibility check, not statistical proof). Also stock Firefox and the other device classes, as before.
- Parity against a preview or production, including whether Cloudflare adds a COOP header of its own: after the next deployment the owner authorizes. Production still sends the header until then.
- WebKit job monitoring over later CI runs (supporting evidence only; any recurrence of the same-signature timeout reopens the issue, `docs/validation/wa6/webkit-goto-2026-12-08/`).
- NEL: a separate matter (PRs #38 to #40), unchanged here.
