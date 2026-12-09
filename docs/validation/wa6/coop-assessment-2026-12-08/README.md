# Cross-Origin-Opener-Policy: assessment and proposed amendment to ADR-0006 §4 (2026-12-08)

**Status: approved by the owner on 2026-12-08 with conditions (§11). Nothing in this document is implemented; the approved amendment is recorded in ADR-0006 §4a (a separate pull request) and the implementation is a further pull request.** This document keeps its original proposal wording as evidence. It does not edit ADR-0006, a test, a workflow or a header. A revised ADR, a changed acceptance assertion and a deployment-header change each need the owner's written approval (CLAUDE.md, non-negotiable 2).

Evidence behind the question: `docs/validation/wa6/webkit-goto-2026-12-08/README.md` (PR #33) and the reproduction in PR #32. **Merge order if approved:** PR #33 first, because that note is not yet on `main` and item 5 of §7 appends to it.

## 1. Summary

- **ORBITAL uses nothing that depends on COOP.** No COEP, no `crossOriginIsolated`, no `SharedArrayBuffer`, no `Atomics`, no isolated-only API, no popups, no cross-origin window relationship, no cookies or browser storage, no framing, no external links. The header is in `_headers`, ADR-0006 §4, one e2e assertion and one deploy check, and nowhere else.
- **What COOP would protect, ORBITAL holds little of.** Its protections are against other sites using a window reference to learn about, or act on, a page. ORBITAL has no accounts, cookies, telemetry or third-party requests (WA-N5) and, by repository search, no browser storage or secrets; its CSP already forbids framing. Cookies that Cloudflare itself might set were not checked.
- **What COOP costs, measured.** On the CI runner's Linux WebKit, the header is the trigger of a navigation that never commits: 881 stalls in 142,423 navigations with `same-origin`, 188 in 18,226 with `same-origin-allow-popups`, 0 in 135,368 with it removed and 0 in 31,094 with `unsafe-none`. The recurring `page.goto` timeout in the suite (five occurrences) matches that stall's signature as far as the logs can show; only the fifth has a server log, and the monitoring in §8 tests the link. Whether stock Safari or users are affected is **not established**.
- **No fix exists in a stable release.** Stable Playwright 1.65.2 (the latest) ships the same WebKit build as the one in use (revision 2388). The three WebKit bugs on this symptom are open. A newer pre-release build (WebKit 2403) was checked in §9 and still stalls.
- **Recommendation: remove COOP from production and from the test server together, and make the test assert its absence.** Risk to ORBITAL as it stands is low and the change is reversible; the conditions that would reverse it are in §5. The owner decides; the decisions are in §10.

## 2. What ORBITAL depends on (inspected 2026-12-08, `main` at 6bf184f)

| Question | Finding | Where |
|---|---|---|
| COOP header | One line, applied to every path | `web/apps/web/public/_headers:10`; ADR-0006 §4 |
| Test asserting it | `expect(headers['cross-origin-opener-policy']).toBe('same-origin')` | `web/apps/web/e2e/smoke.spec.ts:50` |
| Deploy check | `grep -qi '^cross-origin-opener-policy: same-origin'` (the Deploy workflow is disabled) | `.github/workflows/deploy.yml:132` |
| COEP, `crossOriginIsolated`, `SharedArrayBuffer`, `Atomics`, `measureUserAgentSpecificMemory`, `performance.memory` | None in `web/apps`, `web/packages` or `src`; none in any ADR, requirement or the roadmap | repository search |
| Web Workers | One dedicated same-origin module worker (`new Worker(new URL('./sim.worker.ts', …))`); CSP `worker-src 'self'`. No shared or service worker. Messaging is worker `postMessage` and a `MessageChannel`, never between windows | `web/apps/web/src/sim/client.ts:58`, `sim.worker.ts`, `csv.ts` |
| Browser storage | None: no `localStorage`, `sessionStorage`, `indexedDB`, cookies, Cache API or `BroadcastChannel` | repository search; WA-N5 |
| Cross-origin windows | None: no `window.open`, `opener`, `window.parent`/`top`, `<iframe>`, `target="_blank"`, `window.name`, cross-window `postMessage`. No external links in the UI. Clipboard writes only (share link, diagnostic report) | repository search |
| Framing | Forbidden by CSP `frame-ancestors 'none'` | `_headers:6` |
| Memory acceptance | Measured with raw CDP, not an isolation-only API | `docs/validation/wa6/` |
| Device-validation harness | `docs/validation/wa6/device-measure.js:121-122` reads `performance.memory.usedJSHeapSize` (a Chromium-only API that does not need cross-origin isolation; guarded by a fallback). Not changed by this proposal; whether it behaves differently without COOP on a device has not been checked | repository search |
| Lighthouse | Lighthouse 13.6.0 has an `origin-isolation` (COOP) audit with weight 0 in Best Practices; the repository's Best Practices threshold is a `warn` at 0.9 in both configs | `lighthouse` package config (`default-config.js:601`); `web/apps/web/lighthouserc.json` and `lighthouserc.preview.json` |
| Frozen requirements | `docs/requirements-0.1.1.md` and `requirements-0.1.md` do not mention COOP or opener policy | search |
| Planned capability | The Web Alpha out-of-scope list names accounts, server-side saved scenarios, payments and AI tutoring; nothing planned needs isolation, threads or popups | `docs/requirements-web-alpha.md` §out of scope; roadmap |

Requirements that touch the header: **WA-N5** (no cookies, accounts, telemetry or third-party requests) and **WA-N6** ("CSP and headers per ADR-0006"). WA-N6 refers to the ADR's list, so editing the ADR changes what it requires without changing its wording.

## 3. What COOP does, and what removing it changes

General platform behaviour, from public sources read in this session (not tested here):

- `Cross-Origin-Opener-Policy: same-origin` puts the document in its own browsing-context group so cross-origin windows cannot get a window reference to it. [xsleaks.dev](https://xsleaks.dev/docs/defenses/opt-in/coop/) describes this as the defence against XS-Leaks that use window references returned by `window.open`; [MDN](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XS-Leaks) gives frame counting as the example, used to tell whether a user is signed in to a target site.
- With COEP `require-corp` or `credentialless`, it makes a page cross-origin isolated ([MDN `crossOriginIsolated`](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated)), which unlocks `SharedArrayBuffer` and finer timers. ORBITAL sends no COEP, so it is **not** cross-origin isolated today and COOP alone gives it none of those capabilities.
- Reverse tabnabbing through `window.opener` is separately addressed by `noopener`, which browsers now apply to `target="_blank"` by default ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a)); ORBITAL has no such links.

Consequences of removal for ORBITAL:

| Protection lost | Needed by ORBITAL? |
|---|---|
| Another site that opens ORBITAL in a window can hold a reference to it | An attacker learns what they already put in the URL. ORBITAL has no sign-in or account state to leak (WA-N5), and none in browser storage by repository search, so the XS-Leaks this stops have nothing to find. |
| Ability to become cross-origin isolated later | Not used today; not planned. Reinstating COOP and adding COEP is a header change, but the WebKit stall applies again until WebKit fixes it. |
| Process separation from a cross-origin opener (the Spectre-class concern: another site's code sharing a process with ORBITAL where site isolation is incomplete, WebKit in particular) | ORBITAL's process would hold nothing secret to read: no credentials, tokens, cookies or private data. The inverse risk (ORBITAL's code in another site's process) is also nil: ORBITAL runs only its own same-origin code under a CSP with no third-party scripts (WA-E7). |
| A page that opens ORBITAL keeps its window reference and could later navigate that tab to a lookalike page | Works without any per-user state, so it is a real if low-impact loss (phishing of a user who arrived via that page). `target="_blank"` links get `noopener` by default, but a script-opened window does not. ORBITAL cannot prevent a site from opening it; it only loses the severing. Accepted as low for a public, no-login simulator. |

Protections that stay: CSP (`default-src 'self'`, `script-src 'self'` with no inline scripts, `frame-ancestors 'none'`, `form-action 'none'`, `base-uri 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, HSTS, no cookies or storage, no third-party requests. An XSS would defeat COOP too, and `script-src 'self'` is the control against it.

**Residual risk: low and accepted if the owner agrees.** It rises if ORBITAL later adds anything per-user (accounts, saved scenarios, storage), opens windows, or needs isolation; those are the reversal conditions in §5.

## 4. Options

| Option | Stall (reproduction) | Production/test parity | Notes |
|---|---|---|---|
| A. Keep `same-origin` | Stalls; suite stays intermittently red in WebKit | Kept | Waits on WebKit; no fix is in a stable release |
| **B. Remove COOP from production and test** | None in 135,368 navigations | Kept (both lack it) | **Recommended.** One header line; reversible |
| C. Remove from the test server only | None in tests | **Broken**: tests stop exercising a header production sends, so a stall that real Safari users might meet would be invisible | Not recommended |
| D. `same-origin-allow-popups` | Stalls (1.03 %) | Kept | Does not help |
| E. Explicit `unsafe-none` | None (0 in 31,094, one shared context only) | Kept | Same effect as B, but states the default as a header; the ADR would document a no-op; new-context variants untested |
| F. `Cross-Origin-Opener-Policy-Report-Only` | **Not tested** | Kept | Unknown whether it triggers the browsing-context swap; would need a test |

## 5. Proposed amendment text (for ADR-0006, if approved)

Insert after the §4 header block, and add a revision-history row:

> **4a. Amendment: no `Cross-Origin-Opener-Policy` (Proposed 2026-12-08; owner's approval pending).** The list in §4 no longer includes `Cross-Origin-Opener-Policy: same-origin`. Web Alpha uses no cross-origin isolation, `SharedArrayBuffer`, popups, cross-origin window relationship, cookies or browser storage, and holds no per-user state for a cross-origin window to learn; the CSP forbids framing. In Playwright's Linux WebKit, the header makes a navigation sometimes never commit (881 stalls in 142,423 navigations with it, 0 in 135,368 without; `docs/validation/wa6/webkit-goto-2026-12-08/`), The recurring WebKit end-to-end timeouts match that stall's signature; the link is being monitored (validation plan). Whether stock Safari and its users are affected is not established. The header is removed from production and from the test server together so that tests keep running the production policy. **Reversal conditions:** add it back, with COEP if isolation is needed, when Web Alpha gains per-user state (accounts, saved scenarios, storage), opens windows or links to other origins, needs cross-origin isolation, or when a stable WebKit release is shown not to stall.

Revision rows, in the form used for ADR-0003 §4a: `| 4 | <date> | Proposed: amendment 4a, Cross-Origin-Opener-Policy removed from the header list (WebKit navigation stall; no use in Web Alpha). |` and, after approval, `| 5 | <date> | Accepted by the owner on <date> (written approval recorded here); smoke.spec.ts, _headers and the Deploy header check amended. |`, with the amendment's status line naming who approved it and when.

## 6. Newer Playwright and WebKit

Checked 2026-12-08 (read-only except one CI check):

- **Stable:** the latest `@playwright/test` is 1.65.2 (2026-12-01; its only listed change is a dependency bump). It ships the same WebKit as the version in use: revision 2388 (27.2). No newer stable release exists.
- **Pre-release (not a stable release; adopting one is a separate decision):** `1.66.0-alpha` builds carry newer WebKit revisions (2395 on 2026-11-20, 2403 on 2026-12-01, 2405 on 2026-12-08). The newest alpha that satisfies the 7-day rule is 1.66.0-alpha-2026-11-30 (WebKit 2403). Result of running the reproduction on it: §9 (it still stalls).
- **WebKit bug tracker** (read 2026-12-08): bug 327297 "A navigation that switches browsing context group (COOP) sometimes never commits" is NEW, unassigned, last modified 2026-10-19, with no fix, patch or release named. Open related bugs, all NEW: 325840 "[PSON] Late DidStartProvisionalLoadForFrame cancels COOP process-swapped navigation" (assigned, 2026-10-07), 331250 "A stopped or replaced navigation still commits when its Cross-Origin-Opener-Policy response needs a new process" (assigned, 2026-11-12), 331241 (assigned, 2026-11-12). Whether any of them is the cause here is **not established**. No Playwright issue matching the symptom was found (a few searches only).

## 7. Exact items to amend if approved

| # | Item | Change | Needs |
|---|---|---|---|
| 1 | `web/apps/web/public/_headers:10` | Delete the `Cross-Origin-Opener-Policy: same-origin` line. `serve-dist.mjs` reads this file, so the test server follows. | |
| 2 | `docs/decisions/ADR-0006-hosting-and-deployment.md` §4 (line 63) and §6 | Remove the line from the header block; add §4a (text above) and revision 4 | Owner's approval of the ADR revision |
| 3 | `web/apps/web/e2e/smoke.spec.ts:50` | `toBe('same-origin')` becomes an assertion that the header is absent (`toBeUndefined()`), so reintroducing it needs a decision. No other assertion in that test changes. | **Owner's written approval: it changes an existing acceptance assertion** |
| 4 | `.github/workflows/deploy.yml:132` | Replace the `grep -qi '^cross-origin-opener-policy: same-origin'` check with `if grep -qi '^cross-origin-opener-policy' headers.txt; then echo "::error::COOP header present"; exit 1; fi`. A bare `! grep …` would never fail: the step runs under `bash -e`, which ignores a failing negated command (checked). The workflow stays disabled. | Owner's approval (deployment check) |
| 4a | `.github/workflows/deploy.yml:130` (existing, not part of this proposal) | `! grep -qi 'unsafe-inline' headers.txt` has the same defect: under `bash -e` it can never fail the step, so the "no unsafe-inline" header check in the Deploy workflow does not check anything. Found while writing item 4; recommended as a separate fix | Owner's decision; reported, not changed |
| 5 | `docs/validation/wa6/webkit-goto-2026-12-08/README.md` | Append the decision and the measured outcome after the change | none (dated append) |
| 6 | Not changed | `docs/requirements-web-alpha.md` WA-N5, WA-N6 (they defer to ADR-0006), `docs/requirements-0.1.1.md` (frozen; no COOP text), `docs/deploy.md`, roadmap, `serve-dist.mjs`, both Lighthouse configs, PR #32's workflow, `docs/validation/wa6/device-measure.js`, and the historical record in ADR-0006 §3 line 49 ("All six security headers and both caching rules served as written", Deploy runs of 2026-11-25), which describes what was served then and stays as written | |

Already-deployed versions keep the header until the next deploy; production deployment stays disabled and is the owner's.

## 8. Validation plan (focused, if approved)

| Area | Check | Pass condition |
|---|---|---|
| Security | Diff the served headers before and after (preview or the local server): only the COOP line differs. Confirm the CSP, `nosniff`, referrer, permissions and HSTS lines are byte-identical. Repeat the repository search for isolation-dependent features. Review the amendment's reversal conditions against the roadmap at each milestone. | One line removed; nothing else changed |
| Functionality | Full e2e in Chromium, Firefox and WebKit (CI); CSV export, share link, worker run and journeys unchanged; the changed assertion passes. Memory: the ordinary and one maximum-size session on Chromium, because COOP can change the renderer's process handling there (not measured); compare with the recorded 83 to 87 MB and 150 to 218 MB ranges and the 250 MB budget. | All existing assertions pass unchanged; memory within the existing ranges and budget |
| Browser compatibility | Monitor the WebKit job over the next 30 CI runs; the reproduction with the header removed on the current build (already 0 in 135,368). Not run in CI and still required before release: stock Safari (macOS and iPhone) and Firefox, per `docs/validation/wa6/device-validation.md`. | Monitoring, not a pass gate: five occurrences were seen over the WebKit job runs since 2026-12-04 (the run count was not computed), so 30 clean runs are supporting evidence, not proof. Any recurrence reopens the issue. The reproduction result is the stronger evidence. |
| Production-test parity | The test server applies the same `_headers` (unchanged); the changed assertion checks the shipped header set; the Deploy header check updated to match; compare the preview deployment's headers with the local server's when the owner enables a preview deploy. | Local and preview header sets identical |
| Rollback | Re-add the one line (and revert the assertion); no data or state involved | Documented in §5 reversal conditions |

An optional measurement, not a gate: before the change, load the preview from an external page 50 times on a real iPhone and macOS Safari to see whether the stall occurs in real Safari. It would show whether the cost is users or only CI.

## 9. Result of the check on the newer pre-release

One check, run 48165225008 on PR #32's branch (2026-12-08): the same reproduction, header `same-origin`, 15 minutes each, with `@playwright/test` 1.66.0-alpha-2026-11-30 installed in the job only (8 days old, within the 7-day rule; nothing committed to `package.json` or the lockfile). The job installed WebKit revision 2403 (27.2) instead of 2388.

| Variant | Stalls / navigations with WebKit 2403 | Same variant with WebKit 2388, four runs |
|---|---|---|
| F: one context, new page per navigation, 2 workers | 61 / 4,668 (1.31 %) | 63 / 4,650, 60 / 4,890, 64 / 5,843, 61 / 5,826 (1.05 % to 1.35 % per run) |
| D: new context per navigation, 4 workers | 22 / 5,110 (0.43 %) | 22 / 5,512, 10 / 3,643, 10 / 4,338, 22 / 5,664 (0.23 % to 0.40 % per run) |

All 83 stalls were `page.goto` timeouts; no other navigation error and no setup error. **The newer pre-release WebKit build still stalls at the same rate.** So no verified fix exists in a stable release (1.65.2 has the same build as the one in use) or in the newest eligible pre-release. This was one build, one run per variant; it shows the stall is present in revision 2403, not that no later build fixes it. The open WebKit bugs in §6 remain the thing to watch.

## 10. Decisions requested

1. Approve or reject amendment 4a (§5): remove `Cross-Origin-Opener-Policy` from production and the test server together.
2. If approved: your written approval for the changed assertion at `e2e/smoke.spec.ts:50` and for the Deploy header check (§7 items 3 and 4).
3. Whether to fix the existing `deploy.yml:130` check separately (§7 item 4a).
4. Whether to run the optional real-Safari measurement (§8) before or after the change.
5. Whether to adopt a stable Playwright release when one carries a newer WebKit (none exists today).

## 11. Owner's decision and conditions (2026-12-08, appended)

Amendment 4a is approved on these conditions. Where each is handled:

| # | Condition | Handled in |
|---|---|---|
| 1 | Remove COOP consistently from production and the end-to-end test server | Implementation PR (one `_headers` line; the test server reads the same file) |
| 2 | Update ADR-0006: decision, experimental evidence, accepted residual risks, reinstatement conditions | ADR-0006 §4a and revision row 4 (amendment PR) |
| 3 | Change the smoke-test assertion to verify COOP is absent (explicitly approved) | Implementation PR, `e2e/smoke.spec.ts:50` |
| 4 | Correct the Deploy COOP header check so that it fails when the policy is violated (explicitly approved) | Implementation PR, `.github/workflows/deploy.yml:132`, with a regression test |
| 5 | Fix the defective `unsafe-inline` deployment check in a separate, narrowly scoped PR with regression verification | Separate PR (§7 item 4a); a regression test runs the check on fixture headers |
| 6 | Preserve all other security headers, browser coverage, test assertions, timeouts and acceptance criteria | Implementation PR diff; checked in the validation plan |
| 7 | Check whether the hosting environment adds cookies or other security headers | ADR-0006 §4a "Hosting environment", with the dated capture `hosting-headers-2026-12-08.txt` in this folder: no `Set-Cookie` on three GETs; Cloudflare adds `report-to`, `nel`, `alt-svc`, `cf-cache-status`, `cf-ray`, `server`; no COEP, CORP or `X-Frame-Options`, and no second COOP seen (the site still sends the one from `_headers`, so a Cloudflare-added one is checked after the change). One day, one location, temporary domain; preview Version URLs and a real browser not checked. **Open question for the owner:** do NEL reports (browser-originated, to a Cloudflare endpoint) fall under WA-N5 and WA-E7? |
| 8 | Complete the validation plan (§8), including production-test parity and independent review | Implementation PR; results reported there |
| 9 | Stock Safari on macOS and iPhone before public release | `docs/validation/wa6/device-validation.md` §5 update; ADR condition 4; not run |
| 10 | Retain the stable Playwright version; do not adopt the pre-release | ADR-0006 §4a; nothing changed in `package.json` or the lockfile |
| 11 | Retain PR #32 as investigation evidence without merging its experimental workflow | PR #32 stays an open draft |
| 12 | Independent review of the final proposal before implementation | **Re-check run 2026-12-08: CHANGES REQUESTED** (six major, several minor findings, all addressed in later commits of this PR and of the amendment PR); the reviewer then re-checked the open findings: **APPROVE**, with one nit (placeholder in the capture file) fixed afterwards. |

No further large-scale reproduction campaign is planned.

*Added 2026-12-08, after the re-check: the stock Safari procedure in `device-validation.md` §5 (50 loads) is a proposed procedure, not an owner decision; the owner's decision is that stock Safari on macOS and iPhone be validated before public release.*
