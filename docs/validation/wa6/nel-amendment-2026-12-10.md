# Proposed amendment A2: Cloudflare-managed Network Error Logging, and the revised WA-6 and WA-7 plans (draft 2026-12-10, for the owner's approval)

**Status: proposal. Nothing in `docs/requirements-web-alpha.md`, the ADRs, the application or any workflow has changed. Approval is the owner's.** On approval, the changes in §5 are made in one follow-up PR (plus the edit to PR #28's protocol, §5 item 5), recorded in the form of the earlier amendments (`requirements-web-alpha.md` §6.4 A1, ADR-0003 §4a).

**The owner's decisions of 2026-12-10 (summarized):** no custom domain for Web Alpha; keep the free `workers.dev` hosting; amend WA-N5 and WA-E7 narrowly to permit Cloudflare-managed Network Error Logging with transparent disclosure; application-level telemetry, analytics, tracking and advertising stay prohibited; no paid infrastructure, additional backend or further NEL investigations; revise the WA-6 and WA-7 plans; no deployment without explicit authorization. On approval this **supersedes** the earlier route (custom domain with NEL disabled), EX-11, the "no participant on a NEL-serving host" rule and decision 7's deployment to a custom domain. Nothing is deleted: each is marked superseded by A2 with its original text kept (§5).

## 1. What is observed (evidence, unchanged)

- The production `workers.dev` host (2026-12-08) and one preview host (2026-12-09) add `nel: {"report_to":"cf-nel","success_fraction":0.0,"max_age":604800}` and a `report-to` group whose endpoint is a Cloudflare reporting host. `_headers` detach did not remove them on that one preview host. No `Set-Cookie` on any path. (`coop-assessment-2026-12-08/`, `nel-preview-test-2026-12-09/`.)
- Chromium-based browsers (Chrome 71+, Edge 79+) act on it on the evidence found (read through search results, caniuse and MDN not opened in full: `nel-assessment-2026-12-09/` §1); Firefox and Safari on iPhone do not; desktop Safari and Chrome for Android are not established. The browser keeps the policy for up to 7 days.
- With `success_fraction` 0.0 and no `failure_fraction`, reports are for **failed** requests only (the default failure fraction is 1 in the specification, read through a search result, not re-verified). **No report has ever been observed.**
- Every browser receives the headers; some do not act on them.
- The application sets no cookies, accounts, analytics, tracking, advertising or reporting configuration (`public/_headers` has no `report-to`, `nel` or `reporting-endpoints`; `src` and `packages` contain no cookie, beacon or reporting-API use). The NEL headers are added by Cloudflare outside `_headers`; the application cannot read, add or control them.
- **No documented way to turn NEL off on `workers.dev` was found, and one attempt (`_headers` detach on one preview host) did not work.** Asking Cloudflare (O3) was not tried and a Worker script is excluded by the owner; the owner has ruled out further NEL investigation.

## 2. Proposed wording (the base rules keep Reading B)

The owner's Interpretation B stays: the privacy requirements apply to runtime requests from the user's browser, including hosting-provider telemetry. The amendment is a **named exception**, not a change to the base rule.

**WA-N5, now:** "Privacy: no cookies, accounts, telemetry, or third-party requests at runtime."
**WA-N5, proposed:** "Privacy: no cookies, accounts, telemetry, or third-party requests at runtime. **Amendment A2:** the one exception is the Network Error Logging failure reports that a browser may send to the Cloudflare collector named in Cloudflare's own `report-to` response header, on the production `workers.dev` host and its Version URLs, **while** that header's `nel` policy is as observed (`success_fraction` 0.0, Cloudflare collector; see `requirements-web-alpha.md` §A2). The Methodology page discloses it."

**WA-E7, now:** "No `dangerouslySetInnerHTML` (ESLint rule). No runtime third-party requests."
**WA-E7, proposed:** "No `dangerouslySetInnerHTML` (ESLint rule). No runtime third-party requests, except the Network Error Logging reports of Amendment A2 (WA-N5)."

**The A2 subsection in the requirements document (where these limits live, so they are part of the requirement):**
- *Scope:* only that exception, only those hosts, only while the observed `nel` policy holds. A different `success_fraction`, a different collector, a new header, an injected script or any other provider-added behaviour is **not** covered; the exception ends for that case and the release check is repeated.
- *Stays prohibited:* cookies of any kind; accounts; analytics, including Cloudflare Web Analytics or any injected beacon; tracking; advertising; any request from the application's own code to another origin; any `Reporting-Endpoints`, `report-to` or NEL configuration set by the application; third-party fonts, scripts or images.
- *Disclosure:* §3 text on the Methodology page.
- *Not established:* whether the CSP governs the browser's NEL reports; the amendment does not depend on it. The ADR-0006 §4a reinstatement trigger tied to WA-E7 is unaffected: A2 permits no third-party script or content.
- *Approval and form:* revision bump of the requirements document, a revision-history row, and "approved by the owner, <date>", as in §6.4 A1 and ADR-0003 §4a.
- *Duration:* Web Alpha on `workers.dev`. If the owner later adopts a custom domain, NEL can be disabled through the documented zone setting and the exception is not needed there.

## 3. Disclosure (draft text for the Methodology page, "Privacy and hosting")

> ORBITAL sets no cookies and has no accounts, analytics, tracking or advertising. Its code makes no requests to other sites. It is hosted on Cloudflare's free `workers.dev` service. Cloudflare adds a Network Error Logging policy to the pages it serves. In browsers that act on it (Chrome and Edge), if a request to this site fails, the browser may send a short technical report of the failure to a Cloudflare reporting address. Like any request, it reveals your network address to the receiver, and it may include the address of the page, which contains the scenario settings you chose. ORBITAL does not receive, read or control these reports. We found no documented way to turn them off on this free hosting. To our knowledge Firefox and Safari on iPhone do not send them; other browsers are not established. A browser keeps the policy for up to seven days.

**Open before publication:** (a) the exact fields of a NEL report (W3C specification and Cloudflare documentation) must be checked against "a short technical report of the failure"; (b) whether the shared-link address carries scenario data in its query string, as the disclosure assumes (confirmed in code: the app writes the scenario into the address bar's query string during normal use, `web/apps/web/src/state/store.ts`, and the URLs in `device-validation.md` M4 show the form; whether a report includes the page address is the open point (a); the text is hedged "may include"); (c) the claim "no documented way to turn them off" is true of what was read, not a statement about Cloudflare's whole product. The page is part of the product, so its text change follows the usual workflow: tests, size budget, accessibility checks, independent review.

## 4. The revised plans

**Hosting.** No custom domain, no new infrastructure. Production stays on `workers.dev` (`workers_dev: true`, `preview_urls: true` unchanged, so Version URLs keep working). `docs/custom-domain-setup.md` is kept as an optional guide and is **not pursued** for Web Alpha.

**Order.** The A2 follow-up PR (§5, including the Methodology disclosure) merges **before** the release candidate is frozen, so device runs and usability sessions validate the build that carries the disclosure.

**WA-6 (device and browser validation).**
1. Freeze the release candidate: the commit on `main` after the approved WA-6 PRs and the A2 PR, **CI green on exactly that commit**; hash recorded.
2. The owner uploads it as a Version URL (`docs/deploy.md`, "Release-candidate preview": `versions upload` only; each upload needs the owner's explicit authorization). No production deployment is needed for device or usability work.
3. Capture the headers and one body on that URL: COOP absent, the other ADR-0006 §4 headers present, no `Set-Cookie`, the `nel` value as observed (`success_fraction` 0.0, Cloudflare collector; any other value stops the plan until the owner decides), and no injected script (item 6).
4. Device and browser runs on that URL, as in `device-validation.md` (class A automated runs; M1 to M8 on classes B to D, or exceptions; stock Safari on macOS and iPhone including the 50-load check; Firefox, Chrome, Edge; VoiceOver and NVDA; L1 to L8). On **borrowed devices**, use a private window or a fresh profile (the NEL policy persists up to 7 days); this precaution of EX-11 is kept. EX-11 itself is superseded once A2 is approved; until then it stays in force as written.
5. Exceptions decided; WA-6 acceptance recorded, or the remaining exceptions approved in writing.
6. Prohibition checks (proportionate, not a NEL investigation): each captured body has no injected script (the CSP `script-src 'self'` would block one, but the prohibition on analytics is the point); no `set-cookie`; no application-set `report-to` or `reporting-endpoints`; and in a browser network capture of one session, **no request to another origin other than the Cloudflare NEL collector, which A2 names explicitly**.

**WA-7 (usability).**
1. PR #28 stays blocked on the §15 reconciliation (decision 6); its protocol and its report template §10 (which records "`nel` absent, `report-to` absent" per session) change as in §5 item 5. The host is the frozen candidate's Version URL; the earlier custom-domain and unannounced-production-deployment routes (decision 7) are not used. The per-session capture checks the `nel` value as observed, no cookies, no injected script and no unexpected third-party request; a failure (cannot be made, or any of those fails) postpones the session (decision 8 otherwise unchanged). The verbal consent script includes the §3 disclosure in one sentence, and a participant may use a browser that does not send these reports (Firefox or Safari) if they prefer. Decisions 1 to 5 stand.
2. Dry run, five sessions, findings, G3 (the approved re-check rule), then the fixes.
3. After any fix: rebuild, re-freeze (**CI green on that exact commit**) and re-upload the candidate; the Safari 50-load check and the header capture are repeated on the final build's Version URL; the owner decides, and records before the tag, whether anything else from B2 must be repeated (B3.5 of the checklist).

**Release.** `/orbital-release-check`; the owner decides Go; release notes name every exception and the unmeasured items; the owner authorizes the production deployment of the release commit (the Deploy workflow, enabled by the owner for that one run); then a header and body capture on production (COOP absent, no cookies, no injected script, the `nel` value as observed, the other ADR-0006 §4 headers); the tag; the 60 s demo video before the LinkedIn announcement (not a tag blocker); PROJECT_INDEX after the release.

**No longer applies, on approval:** domain purchase, zone and NEL-zone-setting steps, an ADR revision for a custom domain, `workers_dev: false`, the custom-domain deployment route, "NEL absent" as a session entry condition, and EX-11's deviation.

## 5. On approval: the follow-up changes (one PR, plus the edit to PR #28)

Each superseded item is marked "superseded by A2 (date)" with its original text kept (evidence is append-only; the working checklists are annotated, not rewritten):

1. `docs/requirements-web-alpha.md`: WA-N5 and WA-E7 as in §2, the A2 subsection, the revision bump with its history row and "approved by the owner, <date>".
2. ADR-0006: a revision row; production host remains `workers.dev`; the residual NEL exposure recorded as an accepted risk with the disclosure as its condition; the custom-domain row (:52) and the Decision/Status wording that mention a custom domain marked "not pursued for Web Alpha"; the §4a note that the WA-E7-tied reinstatement trigger is unaffected.
3. Methodology page: the §3 text, with tests, size budget, accessibility checks and review.
4. `device-validation.md`: EX-11 marked superseded (borrowed-device precaution kept). `release-checklist-2026-12-09.md`: dated "superseded by A2" notes on B1.1 to B1.3, B3.2, the "Interim NEL deviation for B2" paragraph, the §C row "Not needed once NEL is off on the public domain", and §D, replaced by the §4 plan above. Roadmap dated update (its WA-7 line and the 2026-12-09 NEL note). `custom-domain-setup.md` marked optional, not pursued.
5. PR #28 (after the §15 reconciliation): protocol §2, §9, §10, §11 as in §4, WA-7 item 1.

## 6. Risks the owner accepts by approving

- Chrome and Edge users whose request to the site fails may have a technical report sent to Cloudflare, possibly including the page address with the scenario settings. The project cannot see it and has **no documented way** to stop it on this hosting (one attempt failed; asking Cloudflare was not tried). It is disclosed, not prevented.
- The disclosure's precision depends on the report format (§3, open point a).
- Cloudflare controls these headers and can change them; the exception is conditional on the observed policy (§2), checked at every capture.
- This is an exception for a provider-added mechanism, not a finding that "no data leaves the browser".

## 7. Decisions for the owner

1. Approve, change or reject the wording in §2, including that the base rules keep Reading B and the exception is conditional on the observed `nel` policy.
2. Approve the disclosure placement and text direction in §3 (Methodology page), or choose another place.
3. Approve the revised plans in §4, including serving WA-7 from a Version URL of the frozen candidate.
4. Confirm that `docs/custom-domain-setup.md` stays as an optional guide, not pursued.

## 8. Status update (appended 2026-12-10)

**Approved by the owner on 2026-12-10: all four decisions in §7** (the narrowly scoped NEL exception with Interpretation B and the privacy prohibitions kept; the Methodology disclosure under "Privacy and hosting", subject to factual verification; the revised WA-6 and WA-7 plans on `workers.dev` with Version URLs; the custom-domain guide retained as optional and not pursued). Implemented in the A2 pull request: requirements revision 5 §6.5, ADR-0006 revision 6, the Methodology section, supersession notes.

**Dated note to §3 (a), 2026-12-10.** Checked through one search over the W3C editor's draft and MDN (search summary; the specification not read in full; Cloudflare's documentation not read): a report carries the request URL (path and query removed for DNS and connection failures, fragment removed), `type`, `phase`, `elapsed_time`, `server_ip`, `protocol` and, for other phases, `referrer`, `method` and `status_code`. Because the site sends `Referrer-Policy: no-referrer` (`public/_headers`), the `referrer` field is probably empty in Chromium (reasoning, not checked). The scenario settings reach a report mainly through the requested URL when the page request itself fails. The Methodology sentence was therefore changed from "it may include the address of the page" to "It can include the address that was requested, which for the page itself contains the scenario settings you chose."

