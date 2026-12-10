# Proposed amendment A2: Cloudflare-managed Network Error Logging, and the revised WA-6 and WA-7 plans (draft 2026-12-10, for the owner's approval)

**Status: proposal. Nothing in `docs/requirements-web-alpha.md`, the ADRs, the application or any workflow has changed. Approval is the owner's.** On approval, the changes listed in §5 are made in one follow-up PR, recorded like the earlier amendments (`requirements-web-alpha.md` §6.4 A1, ADR-0003 §4a).

**The owner's decisions of 2026-12-10 (summarized):** no custom domain for Web Alpha; keep the free `workers.dev` hosting; amend WA-N5 and WA-E7 narrowly to permit Cloudflare-managed Network Error Logging with transparent disclosure of its privacy implications; application-level telemetry, analytics, tracking and advertising stay prohibited; no paid infrastructure, additional backend or further NEL investigations; revise the WA-6 and WA-7 plans; no deployment without explicit authorization. This **replaces** the earlier route (custom domain with NEL disabled, and its interim deviation EX-11 and "no participant on a NEL-serving host" rule) once approved. Nothing in those earlier decisions is deleted; they are recorded as superseded.

## 1. What is observed (evidence, unchanged)

- The production `workers.dev` host (2026-12-08) and one preview host (2026-12-09) add `nel: {"report_to":"cf-nel","success_fraction":0.0,"max_age":604800}` and a `report-to` group whose endpoint is a Cloudflare reporting host. `_headers` detach did not remove them on that preview host. No `Set-Cookie` on any path. (`coop-assessment-2026-12-08/`, `nel-preview-test-2026-12-09/`.)
- Chromium-based browsers (Chrome 71+, Edge 79+) act on it on the evidence found; Firefox and Safari on iPhone do not; desktop Safari and Chrome for Android are not established (`nel-assessment-2026-12-09/` §1). The browser keeps the policy for up to 7 days (`max_age` 604800).
- With `success_fraction` 0.0 and no `failure_fraction`, reports are for **failed** requests only (the default failure fraction is 1 in the specification, read through a search result, not re-verified). **No report has ever been observed.**
- The application sets no cookies, accounts, analytics, tracking, advertising or reporting configuration. The NEL headers are added by Cloudflare outside the application's `_headers`; the application cannot read, add or control them.

## 2. Proposed wording

**WA-N5, now:** "Privacy: no cookies, accounts, telemetry, or third-party requests at runtime."

**WA-N5, proposed (revision note: Amendment A2):** "Privacy: no cookies, accounts, analytics, tracking, advertising or application-level telemetry, and no third-party requests made by the application, at runtime. **Amendment A2:** response headers added by the hosting provider, namely Cloudflare's Network Error Logging (`nel`, `report-to`) on the `workers.dev` host, are permitted, provided the Methodology page discloses them as in §3. They are not application code, not controlled by the application, and not a licence for any other telemetry."

**WA-E7, now:** "No `dangerouslySetInnerHTML` (ESLint rule). No runtime third-party requests."

**WA-E7, proposed:** "No `dangerouslySetInnerHTML` (ESLint rule). No runtime third-party requests made by the application's code, assets or configuration. **Amendment A2:** the browser-side Network Error Logging reports that Cloudflare's hosting headers can cause are excepted, as in WA-N5."

**What stays prohibited, stated so it cannot be read as widened:** cookies of any kind; accounts; analytics, including Cloudflare Web Analytics or any injected beacon; tracking; advertising; any request from the application's own code to another origin; any `Reporting-Endpoints`, `report-to` or NEL configuration set by the application itself; third-party fonts, scripts or images. The CSP is unchanged. Whether the CSP governs the browser's NEL reports is not established; the amendment does not depend on it.

**Scope and duration:** the exception covers headers the hosting provider adds on `workers.dev` hosts (production and Version URLs) for Web Alpha. If the owner later adopts a custom domain, NEL can be disabled through the zone setting (documented) and the exception is no longer needed there. If the provider changes what it adds (a new header, a script injection), the exception does not extend to it and the release check (§4, item 4) must be re-run.

## 3. Disclosure (draft text for the Methodology page, "Privacy and hosting")

> ORBITAL sets no cookies and has no accounts, analytics, tracking or advertising. Its code makes no requests to other sites. It is hosted on Cloudflare's free `workers.dev` service. Cloudflare adds a Network Error Logging policy to the pages it serves. In browsers that support it (Chrome and Edge), if a request to this site fails, the browser may send a short technical report of the failure to a Cloudflare reporting address; like any request, it reveals your network address to the receiver. ORBITAL does not receive, read or control these reports and cannot turn them off on this hosting. To our knowledge Firefox and Safari on iPhone do not send them; other browsers are not established. A browser keeps the policy for up to seven days.

**Open before publication (owner or reviewer):** the exact fields of a NEL report are described in the W3C specification and Cloudflare's documentation; the sentence says only "a short technical report of the failure", which should be checked against those texts when the page is edited. The page is part of the product, so its text change follows the usual workflow: tests, size budget, accessibility checks, independent review.

## 4. The revised plans

**Hosting.** No custom domain, no new infrastructure. Production stays on `workers.dev` (`workers_dev: true` and `preview_urls: true` unchanged, so Version URLs keep working). `docs/custom-domain-setup.md` is kept as an optional guide and is **not pursued** for Web Alpha.

**WA-6 (device and browser validation).**
1. Freeze the release candidate: the commit on `main` after the approved WA-6 PRs, CI green on exactly it; hash recorded.
2. The owner uploads it as a Version URL (`docs/deploy.md`, "Release-candidate preview": `versions upload` only; each upload needs the owner's explicit authorization). No production deployment is needed for device or usability work.
3. Capture the headers and one body on that URL: COOP absent, the other ADR-0006 §4 headers present, no `Set-Cookie`, no injected script (item 4 below).
4. Device and browser runs on that URL, as in `device-validation.md` (class A automated runs; M1 to M8 on classes B to D or exceptions; stock Safari on macOS and iPhone including the 50-load check; Firefox, Chrome, Edge; VoiceOver and NVDA; L1 to L8). **EX-11 is superseded once A2 is approved** (the NEL deviation becomes a permitted, disclosed exception); until then it stays in force as written.
5. Exceptions decided; WA-6 acceptance recorded, or the remaining exceptions approved in writing.

**WA-7 (usability).**
1. Protocol PR #28 stays blocked on the §15 reconciliation (decision 6). Changes on approval of A2: the host is the frozen candidate's Version URL (the earlier "custom domain" and "unannounced production deployment" routes are not used, so decision 7's deployment is not needed); the per-session capture checks **cookies, injected scripts and unexpected third-party requests**, not "NEL absent" (a failed or failing check postpones the session, decision 8 otherwise unchanged); the verbal consent script includes the §3 disclosure in one sentence, and a participant may use Firefox or Safari if they prefer not to receive the NEL policy. Decisions 1 to 5 stand.
2. Dry run, five sessions, findings, G3 (the approved re-check rule), rebuild and re-upload of the candidate for any fix, then the Safari 50-load check and the header capture again on the final build.

**Release.** `/orbital-release-check`; the owner decides Go; release notes name every exception and the unmeasured items; the owner authorizes the production deployment of the release commit (the Deploy workflow, enabled by the owner for that one run), then a header and body capture on production (COOP absent, no cookies, no injected script, headers as in ADR-0006 §4 plus the Cloudflare-added ones); the tag; the 60 s demo video before the LinkedIn announcement (not a tag blocker); PROJECT_INDEX after the release.

**What no longer applies:** domain purchase, zone and NEL-zone-setting steps, ADR revision for a custom domain, `workers_dev: false`, the custom-domain deployment route, "NEL absent" as a session entry condition, and the EX-11 deviation (after approval).

**Verification added for the prohibitions (not a NEL investigation):** each captured response body is checked for an injected script (the CSP `script-src 'self'` would block one, but the check is cheap and the prohibition on analytics is the point), and no `set-cookie`, no application-set `report-to` or `reporting-endpoints`, and no request to another origin appear in a browser network capture of one session.

## 5. On approval, in one follow-up PR (no other PRs)

1. `docs/requirements-web-alpha.md`: WA-N5 and WA-E7 as in §2, a "Amendment A2" subsection recording the approval and date, and a revision row.
2. ADR-0006: a revision row; production host remains `workers.dev`; the residual NEL exposure recorded as an accepted risk with this disclosure as its condition; the custom-domain plan marked not pursued for Web Alpha.
3. Methodology page: the §3 text (a small content change with tests, size, accessibility and review).
4. `device-validation.md`: EX-11 marked superseded; `release-checklist-2026-12-09.md` §D replaced by the plan above; roadmap dated update.
5. PR #28's protocol: the host, session-check and consent changes in §4, after the §15 reconciliation.

## 6. Risks the owner accepts by approving

- Chrome and Edge users whose request to the site fails may have a technical report sent to Cloudflare. The project cannot see or stop it on this hosting. It is disclosed, not prevented.
- The disclosure's precision depends on the report format, to be checked as in §3.
- Cloudflare controls these headers and can change them.
- This is an exception for provider-added headers, not a finding that "no data leaves the browser".

## 7. Decisions for the owner

1. Approve, change or reject the wording in §2.
2. Approve the disclosure placement and text direction in §3 (Methodology page), or choose another place.
3. Approve the revised plans in §4, including serving WA-7 from a Version URL of the frozen candidate.
4. Confirm that `docs/custom-domain-setup.md` stays as an optional guide, not pursued.
