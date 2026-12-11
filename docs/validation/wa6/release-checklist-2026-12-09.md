# WA-6 and WA-7 execution checklist, 2026-12-09

Prepared for the owner. **The classification below (blocker or deferrable) is a proposal for the owner to confirm; nothing here changes a requirement, gate, budget or exception.** Sources: `docs/roadmap-web-alpha.md` (WA-6, WA-7, WA-8, G3), `device-validation.md` (checklist and exceptions), `../wa7/usability-protocol.md` (PR #28, draft), `docs/deploy.md`, ADR-0006 §4a, and the owner's decisions of 2026-12-09 (NEL). Status words are "done", "not run" or "open"; "not run" is never "passed".

Constraints that hold throughout: no production deployment, merge, domain purchase or version upload without the owner's explicit authorization; no Worker script or extra backend infrastructure; no further experimental uploads unless essential to release; no acceptance criterion, tolerance or timeout changed to get a pass.

**Owner's confirmations (2026-12-09, after this checklist was prepared):** EX-11's wording, scope, exclusions and expiry are confirmed; the blocker and deferrable classifications below are approved; the 60-second demonstration video must be completed **before the LinkedIn announcement** but does **not** block the release tag; updating PROJECT_INDEX **can follow the release**; the outdated references to PR #25 are corrected in the next relevant documentation update (done in this PR, `device-validation.md` L6 and L7). Custom-domain setup: `docs/custom-domain-setup.md`. The protocol decisions for WA-7 are with the owner (PR #28, §11).

**Superseded 2026-12-10 by Amendment A2 (owner-approved; no custom domain).** Items B1.1 to B1.3, B3.2, the "Interim NEL deviation for B2" paragraph (EX-11 is superseded; its borrowed-device precaution is kept), the §C row "Not needed once NEL is off on the public domain" (reporting-pipeline checks stay out of scope: no further NEL investigation) and §D below are replaced in effect by `nel-amendment-2026-12-10.md` §4 (hosting on `workers.dev`; the release candidate frozen after the A2 PR merges; Version URL for WA-6 and WA-7; per-capture checks of the observed `nel` value, cookies, injected scripts and unexpected third-party requests, with the Cloudflare collector excepted; B3.5 conditions carried; release with production capture). The original text below is kept unchanged.

**Dated note (2026-12-10).** The sentence above that the WA-7 protocol decisions are with the owner is out of date: all eight were answered on 2026-12-09 (protocol §11). The §15 reconciliation is still required before PR #28 merges.

## A. Done (engineering state on `main`)

| Item | State | Evidence |
|---|---|---|
| CSV memory fix (1,000-row chunks) | Done: budget met on class A Chromium (peak ≤ 240 MB; ≤ 231 MB after the COOP change) | `csv-chunk-2026-12-06/`, `coop-removal-2026-12-09/` |
| ADR-0006 amendment 4a (COOP removed), Deploy header checks corrected | Merged; not yet deployed | ADR-0006 §4a, `deploy-header-check-2026-12-08/` |
| WebKit navigation stall isolated to COOP (reproduction; monitored in CI) | Open as monitoring only | `webkit-goto-2026-12-08/` |
| NEL: `_headers` detach does not remove it on the tested preview host | Investigation closed by the owner; the evidence note is in PR #42 and **is not on `main` until #42 is merged** | `nel-preview-test-2026-12-09/` (PR #42, pending) |
| Accessibility in CI (axe 0, Lighthouse), phone sheet and 44 px target fixes, scene geometry, CSV hold | Done in CI and emulation; no real phone yet | roadmap WA-6 status |

## B. Genuine release blockers

Each is needed before the public release, on the owner's own criteria (WA-6 acceptance, G3, the owner's NEL and Safari conditions).

**B1. Host and NEL (owner's release requirement)**

1. Custom domain chosen and configured on a Cloudflare zone (owner; purchase and DNS are the owner's, not mine). Brought forward by the owner's decision so WA-7 can run with NEL disabled.
2. NEL disabled on the custom domain through the documented zone setting, **verified by capturing the served headers** (no `nel`, no `report-to`). Not run. The support opt-out is a **proposed** fallback, not a decision (`nel-assessment-2026-12-09/`).
3. Production `workers.dev` address disabled (`workers_dev: false`) after the custom domain is operational and verified. **Preview URLs are not assumed to keep working**: whether an explicit `preview_urls: true` works with `workers_dev: false` is **not established**. This is a change to the hosting design, so it needs an **ADR-0006 revision with the owner's approval** (the decision names a Version URL per pull request and the Deploy workflow's PR job uses it), plus a PR re-pointing `deploy.yml`, `docs/deploy.md`, the Lighthouse and header-check steps and the RC procedure at the custom domain or removing them, with the owner's approval of the changed Deploy workflow. It must not take effect while owner-operated B2 runs still depend on the preview host (or those runs move to the custom domain). I can prepare both once the domain name is known.
4. Header parity on the deployed host: COOP absent (including any COOP Cloudflare might add), the other ADR-0006 §4 headers present, no cookies. Not run; needs the owner's deployment.

**B2. WA-6 device and browser validation (owner-operated; `device-validation.md`)**

| # | Item | State |
|---|---|---|
| B2.1 | Release candidate frozen: the commit on `main` after the approved WA-6 PRs, CI green on exactly it; hash recorded | open (owner merges; the RC preview upload is on hold until the open product decisions are settled) |
| B2.2 | Class A (the Mac): automated hardware run on the RC, Lighthouse on the RC | not run on a release candidate |
| B2.3 | Classes B, C, D: measure (a laptop, a phone, an Android), or approve an exception: EX-1 (no class B), EX-2 (no class C; **not recommended**), EX-3 (no class D). The owner decides each by naming its ID | open (no device runs yet) |
| B2.4 | Stock Safari on macOS **and** on iPhone: the approved 50-load compatibility check, plus the stock-browser journeys J1–J6 and J8 and the CSV check (`device-validation.md` §5). **No exception** (EX-5 unapproved) | not run |
| B2.5 | Stock Firefox, Chrome and Edge as installed (WA-N4); Firefox 3D needs WebGL 2 (verified only with Playwright's Firefox on a GPU) | not run |
| B2.6 | Screen readers (WA-A10): VoiceOver with Safari on macOS and iOS; NVDA with Firefox and with Chrome on Windows. EX-4 (no Windows machine) is an owner decision; borrowing a machine is preferable | not run |
| B2.7 | Layout and touch (L1–L8 on the devices each row names; L1 is desktop), M8 memory on each device, J7 (≥ 30 fps on class C) | not run |
| B2.8 | Exceptions decided and recorded: EX-1 to EX-6, EX-8, EX-10, and EX-9's remaining device measurement (an exception is never "passed"; named in the release notes and "Known limits") | open |
| B2.9 | (added 2026-12-10, owner-approved) Manual accessibility check of the Methodology page (`/methodology.html`) in stock Firefox on the RC: Developer Tools → Accessibility → "Check for issues: All issues" reports none (or each is recorded); Tab reaches every link in order with visible focus; headings and the "Privacy and hosting" section are listed in the accessibility tree. Needed because axe crashes Playwright's Firefox on this page (`../wa5-firefox-axe-crash.md`) | not run |

**Interim NEL deviation for B2 (owner-approved 2026-12-09; EX-11 in `device-validation.md` §7):** owner-operated WA-6 device and browser validation only, on `workers.dev` or Version URL hosts that still serve NEL; **expires at the public release**; no third-party participant on such a host; record the host on every run; not compliance, only a bounded deviation.

**B3. WA-7 usability test (`../wa7/usability-protocol.md`, PR #28)**

1. Owner approves the protocol (PR #28; decisions in §11, items 1 to 8) and reconciles it with proposal §15, which this repository does not hold.
2. The frozen release candidate is served on the custom domain with NEL verified off **on the day of each session** (owner authorization needed for how it gets there; see §11 item 7 of the protocol).
3. Five participants recruited by the owner; dry run with the owner as participant; five sessions; findings rated; the report `docs/validation/usability-alpha.md` written from the template.
4. **G3:** every critical and high finding fixed and re-checked, or accepted by the owner in writing.
5. **A fix after the sessions produces a new build.** The final build to be released needs, at minimum, the Safari 50-load check on it (B2.4: it is "against the build to be released") and header parity (B1.4), plus CI green on that exact commit; whether anything else from B2 must be repeated is an **owner decision**, recorded before the tag.

**Dated note to B3 (2026-12-10; the text above is unchanged).** Item 1: the eight decisions are answered; proposal §15 governs where it differs, and the reconciliation must be completed before PR #28 merges. Item 2 is **superseded by Amendment A2**: the candidate is served from its Version URL, with the per-session capture of protocol §9. Item 3: also no audio or video recording (anonymized participant-ID notes) and no separate phone session. Item 4: the approved re-check is the owner's check of the fixed task on the rebuilt candidate, plus one new participant for any fix to a critical finding or to a finding about how people read an evidence label.

**B4. Release (WA-8) quality steps the owner needs before authorizing the tag**

0. The roadmap's WA-8 "release-quality checklist (proposal §18)" is not in this repository, like §15 for WA-7: the owner reconciles it with this list.

1. `/orbital-release-check` reports Go (I run it; the Go/No-Go decision and everything below are the owner's).
2. Release notes and the methodology "Known limits" name every approved exception and the unmeasured items (Safari and Firefox memory, classes not measured).
3. Production deployment, `web-v0.1.0` tag and release: the owner's explicit authorization, after WA-7 and G3.

## C. Can be deferred until after Web Alpha (proposal; owner to confirm)

| Item | Why it can wait |
|---|---|
| Replacement preview mechanism for `workers.dev` Version URLs; further NEL experiments (production `workers.dev`, previews with the flags changed) | Owner decision 2026-12-09: no more uploads unless essential; the release does not depend on them |
| Reporting-pipeline checks (whether any NEL report is ever sent) | Not needed once NEL is off on the public domain |
| Altitude-strip rebuild optimization (heap investigation) | Budget met without it |
| Memory measurements on Safari, Firefox, and slower devices beyond what B2 requires | Recorded as "not run" in the notes; part of B2.3 where a device is measured |
| Medium and low usability findings | Go to `BACKLOG.md` (protocol §8) |
| Monitoring the WebKit stall upstream (bug 327297); reinstating COOP or COEP | Reinstatement and re-evaluation follow the triggers in ADR-0006 §4a (including a stable WebKit that does not stall, and a recurrence after removal); not paraphrased here |
| Playwright upgrade past 1.65.1 | Stable version retained by the owner's decision |
| 60 s demo recording and PROJECT_INDEX update (WA-8) | Owner's ruling 2026-12-09: the demo video is required **before the LinkedIn announcement**, not before the tag; PROJECT_INDEX can follow the release |

## D. Suggested order (shortest responsible path)

1. Owner: merge PR #42 (CI must be green); decide the custom-domain name and, when ready, purchase and configure it (owner's action). In parallel, owner reviews PR #28 and this checklist.
2. Claude, once the name is known: the ADR-0006 revision and the Deploy workflow and docs PR for the custom domain (B1.3), and the header-capture command for B1.2 and B1.4.
3. Owner-operated B2 device runs on the existing RC preview host under EX-11, and the exception decisions (B2.3, B2.6, B2.8). **WA-6 acceptance, or the owner's explicit approval of its remaining exceptions, is the entry condition for WA-7 sessions** (protocol §9); the two overlap only if the owner decides so and amends the protocol.
4. Owner: authorize the RC on the custom domain; capture headers (B1.2, B1.4); then run the B3 sessions.
5. G3, then any rebuild (B3.5), then B4 and the owner's release authorization. EX-11 expires at that release.

**Dated note to §D (2026-12-10; the list above is unchanged and superseded by Amendment A2).** The current order, from `nel-amendment-2026-12-10.md` §4: (1) the owner provides proposal §15; differences are recorded in PR #28; the owner reviews and merges it; (2) freeze the release candidate (commit on `main`, CI green on exactly it, hash recorded); (3) the owner **authorizes** and runs the Version URL upload (`docs/deploy.md`, "Release-candidate preview"); (4) header and body capture on that URL (COOP absent, the other ADR-0006 §4 headers present, the observed `nel` value, no cookie, no injected script, no unexpected third-party request); (5) B2 on that URL, including B2.9; (6) exceptions decided and WA-6 acceptance recorded; (7) WA-7 dry run and five sessions, with a capture before each (protocol §9); (8) G3: fixes, re-freeze and re-upload with a new authorization, the protocol §8 re-check, the Safari 50-load check and capture on the final build, the B3.5 decision recorded; (9) `/orbital-release-check`; the owner decides and authorizes the production deployment; then a production capture, the tag, the demo video before LinkedIn, and PROJECT_INDEX after the release.

**Dated note (2026-12-10, after the §15 reconciliation).** To follow the work, use [`device-guide.md`](device-guide.md) (WA-6) and [`../wa8/release-quality-checklist.md`](../wa8/release-quality-checklist.md) (proposal §18, with the items to merge before the freeze). The protocol is reconciled with §15 (`../wa7/usability-protocol.md` §11).
